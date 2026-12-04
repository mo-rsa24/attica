import {useEffect, useState} from 'react';
import {Link} from 'react-router-dom';
import {useAuth} from '../AuthContext';
import Card from '../components/ui/Card';
import {focusRing} from '../components/ui/classes';
import './message-inbox.css';

// The list at /dm, and the left column of a conversation on a desktop. The server owns room visibility.
export default function MessageInboxPage({selectedId}) {
    const {tokens, user} = useAuth();
    const access = tokens?.access;
    const [attempt, setAttempt] = useState(0);
    const [result, setResult] = useState({state: 'loading', rooms: []});

    useEffect(() => {
        if (!access) return;
        const controller = new AbortController();
        setResult({state: 'loading', rooms: [], access});
        async function load() {
            try {
                const response = await fetch('/api/chat/rooms/list/', {
                    headers: {Authorization: `Bearer ${access}`},
                    signal: controller.signal,
                });
                if (!response.ok) throw new Error('Unable to load conversations.');
                const rooms = await response.json();
                // This API returns a bare array, not a paginated response.
                if (!Array.isArray(rooms)) throw new Error('Invalid room list.');
                if (!controller.signal.aborted) setResult({state: 'idle', rooms, access});
            } catch {
                if (!controller.signal.aborted) setResult({state: 'error', rooms: [], access});
            }
        }
        load();
        return () => controller.abort();
    }, [access, attempt]);

    // Never show a previous session's rooms while authentication changes.
    const state = !access ? 'signed-out' : result.access !== access ? 'loading' : result.state;

    return (
        <main className="message-inbox">
            <header className="message-inbox-head">
                <h1>Messages</h1>
                <p>Open an existing conversation.</p>
            </header>
            {state === 'signed-out' ? (
                <Card><p>Please sign in to view your messages.</p><Link className={focusRing} to="/login">Sign in</Link></Card>
            ) : (
                <Card aria-label="Conversations" state={state}
                    errorMessage="We could not load your conversations. Please try again."
                    onRetry={() => setAttempt(value => value + 1)}>
                    {result.rooms.length === 0 ? (
                        <div className="message-inbox-empty">
                            <h2>No conversations yet</h2>
                            <p>Your existing conversations will appear here.</p>
                        </div>
                    ) : (
                        <ul className="message-inbox-list">
                            {result.rooms.map(room => {
                                // Match DirectMessagePage's participant-based label, not the active role.
                                const name = user ? (room.organizer === user.id
                                    ? room.vendor_username : room.organizer_username) : null;
                                return (
                                    <li key={room.id}>
                                        <Link to={`/dm/${room.id}`} aria-current={String(room.id) === selectedId ? 'page' : undefined} className={`message-inbox-room ${focusRing}`}>
                                            <span className="message-inbox-name">{name || 'Conversation'}</span>
                                            {room.event_name && <span className="message-inbox-event">{room.event_name}</span>}
                                            <span className="message-inbox-open">Open conversation</span>
                                        </Link>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </Card>
            )}
        </main>
    );
}
