"""Private agenda validation and persistence; deliberately independent of scheduling."""
import copy
import re
from datetime import datetime, timezone as datetime_timezone
from uuid import UUID
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from django.db import transaction
from django.db.models import F
from django.http import Http404
from django.utils import timezone
from rest_framework.exceptions import APIException, ValidationError
from rest_framework.parsers import JSONParser
from rest_framework.response import Response

from .models import EventDraft, RunOfShow

MAX_BYTES = 256 * 1024


class PayloadTooLarge(APIException):
    status_code = 413
    default_detail = {"error": {"code": "payload_too_large"}}


class AgendaJSONParser(JSONParser):
    def parse(self, stream, media_type=None, parser_context=None):
        from io import BytesIO
        body = stream.read(MAX_BYTES + 1)
        if len(body) > MAX_BYTES:
            raise PayloadTooLarge()
        return super().parse(BytesIO(body), media_type, parser_context)


def fail(path, message):
    raise ValidationError({path: message})


def fields(value, required, optional, path):
    if not isinstance(value, dict) or set(value) - set(required) - set(optional) or set(required) - set(value):
        fail(path, "Invalid, missing, or unknown fields.")


def identifier(value, path):
    try:
        if not isinstance(value, str):
            raise ValueError
        return str(UUID(value))
    except (ValueError, AttributeError):
        fail(path, "Expected UUID.")


def title(value, path):
    if not isinstance(value, str) or not value.strip() or len(value) > 200:
        fail(path, "Use 1–200 characters.")
    try:
        value.encode('utf-8')
    except UnicodeEncodeError:
        fail(path, 'Expected valid Unicode text.')
    return value.strip()


def instant(value, zone, path):
    if not isinstance(value, str) or not re.fullmatch(r"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})", value):
        fail(path, "Expected a full timestamp with explicit offset.")
    try:
        parsed = datetime.fromisoformat(value.replace('Z', '+00:00'))
        local = parsed.astimezone(zone)
        if local.replace(tzinfo=None) != parsed.replace(tzinfo=None) or local.utcoffset() != parsed.utcoffset():
            raise ValueError
        return parsed.astimezone(datetime_timezone.utc).isoformat()
    except (ValueError, OverflowError):
        fail(path, "Timestamp does not exist in, or match, the selected timezone.")


def validate(payload):
    fields(payload, ('expected_revision', 'timezone', 'items'), ('template_applied',), 'body')
    revision = payload['expected_revision']
    if type(revision) is not int or not 0 <= revision < 9223372036854775807:
        fail('expected_revision', 'Expected a nonnegative revision.')
    name = payload['timezone']
    try:
        if not isinstance(name, str) or len(name) > 64:
            raise ValueError
        zone = ZoneInfo(name)
    except (ValueError, ZoneInfoNotFoundError):
        fail('timezone', 'Expected an IANA timezone.')
    template = payload.get('template_applied')
    if template is not None:
        fields(template, ('key', 'version'), (), 'template_applied')
        if template['key'] not in ('concert', 'workshop') or type(template['version']) is not int or template['version'] != 1:
            fail('template_applied', 'Unsupported template.')
    rows = payload['items']
    if not isinstance(rows, list) or len(rows) > 200:
        fail('items', 'At most 200 items are allowed.')
    item_ids, track_ids, performers = set(), set(), {}
    result = []
    for index, raw in enumerate(rows):
        path = f'items.{index}'
        fields(raw, ('id', 'title', 'kind', 'starts_at', 'ends_at'), ('performer_ref', 'setlist'), path)
        row = copy.deepcopy(raw)
        row['id'] = identifier(row['id'], path + '.id')
        if row['id'] in item_ids:
            fail(path, 'Duplicate item ID.')
        item_ids.add(row['id'])
        row['title'] = title(row['title'], path + '.title')
        if row['kind'] not in ('soundcheck', 'set', 'changeover', 'session', 'break', 'other'):
            fail(path + '.kind', 'Unsupported kind.')
        start, end = row['starts_at'], row['ends_at']
        if (start is None) != (end is None):
            fail(path, 'Both times must be null or both specified.')
        if start is not None:
            row['starts_at'] = instant(start, zone, path + '.starts_at')
            row['ends_at'] = instant(end, zone, path + '.ends_at')
            if datetime.fromisoformat(row['ends_at']) <= datetime.fromisoformat(row['starts_at']):
                fail(path, 'End must be after start; include the next date for midnight.')
        performer = row.setdefault('performer_ref', None)
        if performer is not None:
            fields(performer, ('id', 'label'), (), path + '.performer_ref')
            performer['id'] = identifier(performer['id'], path)
            performer['label'] = title(performer['label'], path)
            if performer['id'] in performers and performers[performer['id']] != performer['label']:
                fail(path, 'Repeated performer references must use the same label.')
            performers[performer['id']] = performer['label']
        tracks = row.setdefault('setlist', [])
        if not isinstance(tracks, list) or len(tracks) > 100 or (tracks and row['kind'] != 'set'):
            fail(path + '.setlist', 'Only sets may have tracks, with at most 100 per set.')
        for track in tracks:
            fields(track, ('id', 'title'), (), path + '.setlist')
            track['id'] = identifier(track['id'], path)
            track['title'] = title(track['title'], path)
            if track['id'] in track_ids:
                fail(path, 'Duplicate track ID.')
            track_ids.add(track['id'])
        result.append(row)
    if len(track_ids) > 1000:
        fail('items', 'At most 1000 tracks are allowed.')
    return result


def representation(draft_id, agenda):
    rows = copy.deepcopy(agenda.items) if agenda else []
    timed, untimed = [], []
    zone = ZoneInfo(agenda.timezone) if agenda else None
    for row in rows:
        if row['starts_at'] is None:
            untimed.append(row['id'])
        else:
            start, end = (datetime.fromisoformat(row[key]) for key in ('starts_at', 'ends_at'))
            timed.append((row['id'], start, end))
            row['starts_at'], row['ends_at'] = start.astimezone(zone).isoformat(), end.astimezone(zone).isoformat()
    warnings = []
    if untimed:
        warnings.append({'code': 'untimed_items', 'item_ids': untimed})
    overlaps = set()
    for index, (ident, start, end) in enumerate(timed):
        for other, other_start, other_end in timed[index + 1:]:
            if start < other_end and other_start < end:
                overlaps.update((ident, other))
    if overlaps:
        warnings.append({'code': 'overlap', 'item_ids': [row['id'] for row in rows if row['id'] in overlaps]})
    if any(a[1] > b[1] for a, b in zip(timed, timed[1:])):
        warnings.append({'code': 'non_chronological_order', 'item_ids': [row[0] for row in timed]})
    return dict(id=str(agenda.pk) if agenda else None, parent={'type': 'event_draft', 'id': draft_id},
                schema_version=1, revision=agenda.revision if agenda else 0,
                timezone=agenda.timezone if agenda else None, items=rows,
                template_applied=agenda.template_applied if agenda else None,
                updated_at=agenda.updated_at.isoformat() if agenda else None, warnings=warnings)


def endpoint(request, pk):
    if getattr(request.user, 'user_type', None) != 'organizer':
        raise Http404
    try:
        draft_id = int(pk)
    except (TypeError, ValueError):
        raise Http404 from None
    if not 0 < draft_id <= 9223372036854775807:
        raise Http404
    owned = EventDraft.objects.filter(pk=draft_id, organizer=request.user)
    if request.method == 'GET':
        draft = owned.first()
        if draft is None:
            raise Http404
        return Response(representation(draft.pk, RunOfShow.objects.filter(event_draft=draft).first()))
    payload = request.data
    # Parent locking serializes creation/deletion on PostgreSQL. SQLite's configured
    # IMMEDIATE transaction acquires its write lock before reads. The no-op update
    # also acquires it first when using a default DEFERRED SQLite transaction.
    with transaction.atomic():
        if not owned.update(current_step=F('current_step')):
            raise Http404
        draft = owned.select_for_update().get()
        agenda = RunOfShow.objects.filter(event_draft=draft).first()
        rows = validate(payload)
        revision = agenda.revision if agenda else 0
        if payload['expected_revision'] != revision:
            return Response({'error': {'code': 'revision_conflict', 'current_revision': revision}}, status=409)
        if agenda:
            if payload['timezone'] != agenda.timezone:
                fail('timezone', 'Timezone is frozen after the first save.')
            if 'template_applied' in payload and payload['template_applied'] != agenda.template_applied:
                fail('template_applied', 'Template provenance is frozen after the first save.')
            # Track identity belongs to its original item when retained.
            owners = {track['id']: row['id'] for row in agenda.items for track in row['setlist']}
            if any(track['id'] in owners and owners[track['id']] != row['id'] for row in rows for track in row['setlist']):
                fail('items', 'Tracks cannot move between item scopes.')
            changed = RunOfShow.objects.filter(pk=agenda.pk, revision=revision).update(
                items=rows, revision=F('revision') + 1, updated_at=timezone.now())
            if not changed:
                agenda.refresh_from_db()
                return Response({'error': {'code': 'revision_conflict', 'current_revision': agenda.revision}}, status=409)
            agenda.refresh_from_db()
        else:
            agenda = RunOfShow.objects.create(event_draft=draft, timezone=payload['timezone'], items=rows,
                                              template_applied=payload.get('template_applied'), revision=1)
        return Response(representation(draft.pk, agenda))
