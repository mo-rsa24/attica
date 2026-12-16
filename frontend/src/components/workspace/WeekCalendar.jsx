import { flushSync } from 'react-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { focusRing } from '../ui/classes';
import { DAY_NAMES, HOURS, addDays, pad, slotIsPast, weekTitle } from './weekDates';
import { focusDay, focusSlot } from './focus';
import { STATUS_LOOKS, PROVIDER_STATUS } from './providerStatus';

const KEY_MOVES = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const ROWS = 'grid grid-rows-[repeat(14,minmax(0,1fr))]';

/** One week of hours. The slots share one tab stop, and arrow keys move between them. */
export default function WeekCalendar({
  weekStart, canGoBack, onChangeWeek, hint, blocks, selectedId, openSlot, cursor, onCursor,
  phoneDay, onPhoneDay, isPhone, oneDay, onPickSlot, onPickBlock, children,
}) {
  const moveCursor = (day, hour) => {
    const next = {
      day: Math.max(0, Math.min(6, day)),
      hour: Math.max(HOURS[0], Math.min(HOURS[HOURS.length - 1], hour)),
    };
    // Focus moves inside the key press, so a fast second press starts from the new slot.
    flushSync(() => {
      onCursor(next);
      onPhoneDay(next.day);
    });
    focusSlot(next);
  };

  const onSlotKey = (day, hour) => (event) => {
    const move = KEY_MOVES[event.key];
    if (!move) return;
    event.preventDefault();
    moveCursor(day + move[0], hour + move[1]);
  };

  const onHeadKey = (day) => (event) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = Math.max(0, Math.min(6, day + step));
    flushSync(() => {
      onPhoneDay(next);
      onCursor({ day: next, hour: cursor.hour });
    });
    focusDay(next);
  };

  const weekButton = `inline-flex h-control w-control flex-none items-center justify-center rounded-pill text-content-muted transition-colors duration-state ease-standard hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-disabled ${focusRing}`;

  return (
    <main aria-label="Week calendar" className="relative flex min-h-0 min-w-0 flex-col bg-surface-card">
      <div className="flex h-11 flex-none items-center gap-inline border-b border-line-subtle px-2 min-[861px]:h-auto min-[861px]:min-h-11 min-[861px]:flex-wrap">
        <button type="button" aria-label="Previous week" disabled={!canGoBack} onClick={() => onChangeWeek(-1)} className={weekButton}>
          <ChevronLeft aria-hidden="true" size={18} />
        </button>
        <button type="button" aria-label="Next week" onClick={() => onChangeWeek(1)} className={weekButton}>
          <ChevronRight aria-hidden="true" size={18} />
        </button>
        <h1 className="truncate text-card-title text-content-primary">{weekTitle(weekStart)}</h1>
        <span className="ml-auto truncate pr-2 text-caption text-content-muted max-[860px]:hidden min-[861px]:whitespace-normal min-[861px]:py-1 min-[861px]:text-right" hidden={oneDay}>{hint}</span>
      </div>

      <div className={`grid flex-none border-b border-line-subtle ${oneDay ? 'grid-cols-7' : 'grid-cols-[56px_repeat(7,minmax(0,1fr))] max-[860px]:grid-cols-7'}`}>
        {!oneDay && <span className="max-[860px]:hidden" />}
        {DAY_NAMES.map((name, day) => {
          const date = addDays(weekStart, day);
          const on = phoneDay === day;
          return (
            <button
              key={name}
              type="button"
              data-day={day}
              tabIndex={isPhone && on ? 0 : -1}
              aria-label={`${name} ${date.getDate()}`}
              aria-pressed={isPhone || oneDay ? on : undefined}
              onClick={() => { onPhoneDay(day); onCursor({ day, hour: cursor.hour }); }}
              onKeyDown={onHeadKey(day)}
              className={`flex min-h-9 items-baseline justify-center gap-1 border-l border-line-subtle px-0.5 py-1.5 text-caption text-content-muted max-[860px]:min-h-12 max-[860px]:flex-col max-[860px]:items-center max-[860px]:gap-0 max-[860px]:border-l-0 ${oneDay ? 'min-h-12 flex-col items-center gap-0 border-l-0' : ''} ${on ? (oneDay ? 'bg-action-primary-subtle shadow-[inset_0_-2px_0_rgb(var(--color-action-primary))]' : 'max-[860px]:bg-action-primary-subtle max-[860px]:shadow-[inset_0_-2px_0_rgb(var(--color-action-primary))]') : ''} ${focusRing}`}
            >
              <span>{name.slice(0, 3)}</span>
              <b className="text-body font-semibold text-content-primary">{date.getDate()}</b>
            </button>
          );
        })}
      </div>

      <div className={`relative grid min-h-0 flex-1 ${oneDay ? 'grid-cols-[48px_minmax(0,1fr)]' : 'grid-cols-[56px_repeat(7,minmax(0,1fr))] max-[860px]:grid-cols-[48px_minmax(0,1fr)]'}`}>
        <div className={`${ROWS} min-h-0`}>
          {HOURS.map((hour) => (
            <div key={hour} className="pr-2 pt-0.5 text-right text-caption text-content-muted">{pad(hour)}:00</div>
          ))}
        </div>
        {DAY_NAMES.map((name, day) => (
          <div key={name} className={`${ROWS} relative min-h-0 border-l border-line-subtle ${phoneDay === day ? '' : (oneDay ? 'hidden' : 'max-[860px]:hidden')}`}>
            {HOURS.map((hour, row) => {
              const past = slotIsPast(weekStart, day, hour);
              const open = openSlot?.day === day && openSlot?.hour === hour;
              return (
                <button
                  key={hour}
                  type="button"
                  data-slot={`${day}-${hour}`}
                  tabIndex={cursor.day === day && cursor.hour === hour ? 0 : -1}
                  aria-disabled={past || undefined}
                  aria-label={`${past ? 'Past time, ' : 'Add an event on '}${name} at ${pad(hour)}:00`}
                  onClick={() => { if (!past) onPickSlot(day, hour); }}
                  onKeyDown={onSlotKey(day, hour)}
                  className={`block h-full w-full transition-colors duration-state ease-standard focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-line-focus ${row ? 'border-t border-line-subtle' : ''} ${past ? 'cursor-not-allowed bg-surface-page' : 'hover:bg-surface-muted'} ${open ? 'bg-action-primary-subtle hover:bg-action-primary-subtle' : ''}`}
                />
              );
            })}
            {blocks.filter((block) => block.day === day).map((block) => {
              // Letters need the column's full width. A narrower block keeps them in its label and tooltip.
              const showLetters = block.lanes === 1 && block.parties?.some((party) => party.status !== 'none');
              const showTime = !showLetters || block.endHour - block.startHour > 1;
              return (
              <button
                key={block.id}
                type="button"
                data-block={block.id}
                aria-label={`${block.name}, ${block.live ? 'published' : 'draft'}, ${block.time}${block.parties?.some((party) => party.status !== 'none') ? `. ${block.parties.map((party) => party.title).join('. ')}` : ''}`}
                onClick={() => onPickBlock(block.id)}
                style={{
                  top: block.top,
                  height: block.height,
                  left: `calc(3px + (100% - 6px) * ${block.lane} / ${block.lanes})`,
                  width: `calc((100% - 6px) / ${block.lanes})`,
                }}
                className={`absolute z-[5] flex min-h-control flex-col gap-0.5 overflow-hidden rounded-[7px] border px-[7px] py-[5px] text-left text-content-primary ${block.live ? 'border-status-success-mark bg-status-success-surface' : 'border-action-primary bg-action-primary-subtle'} ${block.id === selectedId ? 'ring-2 ring-action-primary' : ''} ${focusRing}`}
              >
                <span className={`flex-none text-label font-semibold leading-tight ${block.endHour - block.startHour <= 1 ? 'truncate' : '[overflow-wrap:anywhere]'}`}>{block.name}</span>
                {showTime && <span className="min-h-0 truncate text-caption leading-tight text-content-muted">{block.time}</span>}
                {showLetters && (
                    <span aria-hidden="true" className="flex flex-none gap-0.5">
                      {block.parties.map((party) => (
                        <span
                          key={party.letter}
                          data-party={party.letter}
                          title={party.title}
                          className={`inline-flex h-4 w-4 items-center justify-center rounded-pill text-[10px] font-semibold ${STATUS_LOOKS[PROVIDER_STATUS[party.status].look].chip}`}
                        >
                          {party.letter}
                        </span>
                      ))}
                    </span>
                )}
              </button>
              );
            })}
          </div>
        ))}
        {children}
      </div>
    </main>
  );
}
