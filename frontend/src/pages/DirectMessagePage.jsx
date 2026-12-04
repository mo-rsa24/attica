import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {useNavigate, useParams, useSearchParams} from 'react-router-dom';
import {FaArrowLeft, FaPaperPlane, FaPaperclip, FaCalendarAlt} from 'react-icons/fa';
import {useDebouncedCallback} from 'use-debounce';
import {useAuth} from '../AuthContext';
import BidModal from '../components/chat/BidModal';
import {BookingStatusBadge} from '../components/booking';

const MessageBubble = ({message, isMe, canActOnBid, onBidAction}) => {
    const attachments = message.attachments || [];
    const bid = message.bid_details;
    const bidTextClass = 'text-content-body';

    return (
        <div className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
            <div
                data-bubble={isMe ? 'mine' : 'theirs'}
                className={`min-w-0 max-w-[80%] min-[861px]:max-w-[min(68ch,80%)] border [overflow-wrap:anywhere] px-4 py-3 rounded-2xl shadow-sm text-content-primary ${
                    isMe ? 'bg-action-primary-subtle border-action-primary rounded-br-none' : 'bg-surface-card border-line-subtle rounded-bl-none'
                } space-y-2`}
            >
                {bid && (
                    <div
                        className={`rounded-lg border border-line-subtle p-3 space-y-2 ${isMe ? 'bg-surface-card' : 'bg-surface-page'}`}>
                        <p className="text-sm font-semibold">Bid: {bid.currency} {bid.amount}</p>
                        {bid.tier && <p className={`text-xs ${bidTextClass}`}>{bid.tier}</p>}
                        {bid.notes && <p className={`text-xs mt-1 ${bidTextClass}`}>{bid.notes}</p>}
                        <p className={`text-xs mt-2 ${bidTextClass}`}>Status: {bid.status}</p>
                        {bid.counter_amount &&
                            <p className={`text-xs ${bidTextClass}`}>Counter: {bid.counter_amount}</p>}
                        {canActOnBid && (
                            <div className="flex flex-wrap gap-2">
                                <button
                                    type="button"
                                    className="min-h-control rounded-pill bg-action-primary px-4 text-label text-content-inverse hover:bg-action-primary-hover"
                                    onClick={() => onBidAction?.(bid.id, 'accept')}
                                >
                                    Accept
                                </button>
                                <button
                                    type="button"
                                    className="min-h-control rounded-pill border border-action-danger bg-surface-card px-4 text-label text-action-danger hover:bg-status-danger-surface"
                                    onClick={() => onBidAction?.(bid.id, 'decline')}
                                >
                                    Decline
                                </button>
                            </div>
                        )}
                    </div>
                )}
                {message.text && <p className="text-sm leading-relaxed">{message.text}</p>}
                {attachments.length > 0 && (
                    <div className="space-y-2">
                        {attachments.map((att) => (
                            <AttachmentPreview key={att.id} attachment={att}/>
                        ))}
                    </div>
                )}
                <p className="text-[11px] text-content-muted">
                    {new Date(message.created_at).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}
                    {message.read_at && ' • Read'}
                </p>
            </div>
        </div>
    );
};

const AttachmentPreview = ({attachment}) => {
    const isImage = attachment.file?.match(/\.(png|jpe?g|gif|webp)$/i);
    return (
        <div className="text-sm">
            {isImage ? (
                <img src={attachment.file} alt={attachment.original_name || 'Attachment'}
                     className="max-h-52 rounded-lg"/>
            ) : (
                <a href={attachment.file} target="_blank" rel="noreferrer"
                   className="min-h-6 text-xs text-action-primary-hover underline flex items-center gap-2">
                    <FaPaperclip/>
                    {attachment.original_name || 'Download file'}
                </a>
            )}
        </div>
    );
};

export default function DirectMessagePage() {
    const {roomId} = useParams();
    const [searchParams] = useSearchParams();
    const {user, tokens} = useAuth();
    const navigate = useNavigate();

    const [room, setRoom] = useState(null);
    const [messages, setMessages] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [composerText, setComposerText] = useState('');
    const [uploading, setUploading] = useState(false);
    const [pendingFiles, setPendingFiles] = useState([]);
    const [showBidModal, setShowBidModal] = useState(false);
    const [socketError, setSocketError] = useState(false);

    // Booking context
    const [booking, setBooking] = useState(null);
    const bookingId = searchParams.get('booking');

    const socketRef = useRef(null);
    const listRef = useRef(null);
    const reconnectRef = useRef(null);
    const typingTimeoutRef = useRef(null);
    const [isTyping, setIsTyping] = useState(false);
    const [typingUser, setTypingUser] = useState(null);

    const counterpart = useMemo(() => {
        if (!room || !user) return null;
        const isOrganizer = room.organizer === user.id;
        const otherName = isOrganizer ? room.vendor_username : room.organizer_username;
        const otherId = isOrganizer ? room.vendor : room.organizer;
        return {id: otherId, name: otherName};
    }, [room, user]);

    const wsUrl = useMemo(() => {
        if (!roomId) return null;
        const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
        return `${protocol}://${window.location.host}/ws/chat/rooms/${roomId}/?token=${tokens?.access || ''}`;
    }, [roomId, tokens]);

    const appendMessages = useCallback((incoming = []) => {
        setMessages((prev) => {
            const byId = new Map(prev.map((m) => [m.id, m]));
            incoming.forEach((msg) => {
                if (msg?.id) {
                    byId.set(msg.id, {...(byId.get(msg.id) || {}), ...msg});
                }
            });
            const merged = Array.from(byId.values());
            merged.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
            return merged;
        });
    }, []);

    const fetchMessages = useCallback(async () => {
        if (!tokens?.access) return;
        const res = await fetch(`/api/chat/rooms/${roomId}/messages/`, {
            headers: {Authorization: `Bearer ${tokens.access}`},
        });
        if (res.ok) {
            const msgs = await res.json();
            appendMessages(msgs || []);
        }
    }, [appendMessages, roomId, tokens]);

    const markAsRead = useCallback((messageId) => {
        if (socketRef.current?.readyState === WebSocket.OPEN) {
            socketRef.current.send(JSON.stringify({
                type: 'read_receipt',
                message_id: messageId,
            }));
        }
    }, []);

    const sendTyping = useDebouncedCallback(() => {
        if (socketRef.current?.readyState === WebSocket.OPEN) {
            socketRef.current.send(JSON.stringify({type: 'typing'}));
        }
    }, 500, {leading: true, trailing: false});


    useEffect(() => {
        if (!tokens?.access) {
            setError('Please sign in to view your messages.');
            setLoading(false);
            return;
        }
        let cancelled = false;
        const load = async () => {
            setLoading(true);
            try {
                const roomRes = await fetch(`/api/chat/rooms/${roomId}/`, {
                    headers: {Authorization: `Bearer ${tokens.access}`},
                });
                const messagesRes = await fetch(`/api/chat/rooms/${roomId}/messages/`, {
                    headers: {Authorization: `Bearer ${tokens.access}`},
                });
                if (!roomRes.ok) throw new Error('Unable to load room.');
                if (!messagesRes.ok) throw new Error('Unable to load messages.');
                const roomData = await roomRes.json();
                const msgs = await messagesRes.json();
                if (!cancelled) {
                    setRoom(roomData);
                    appendMessages(msgs || []);
                }
            } catch (err) {
                if (!cancelled) setError(err.message || 'Failed to load chat.');
            } finally {
                if (!cancelled) setLoading(false);
            }
        };
        load();
        return () => {
            cancelled = true;
        };
    }, [appendMessages, roomId, tokens]);

    useEffect(() => {
        if (!wsUrl) return;
        const connect = () => {
            const socket = new WebSocket(wsUrl);
            socketRef.current = socket;
            socket.onopen = () => setSocketError(false);
            socket.onmessage = (event) => {
                const payload = JSON.parse(event.data);
                if (payload.type === 'message' && payload.message) {
                    appendMessages([payload.message]);
                    // Auto-mark as read if message is from other user and page is visible
                    if (payload.message.sender !== user?.id && document.visibilityState === 'visible') {
                        markAsRead(payload.message.id);
                    }
                } else if (payload.type === 'bid' && payload.message) {
                    appendMessages([payload.message]);
                } else if (payload.type === 'typing' && payload.user !== user?.username) {
                    setTypingUser(payload.user);
                    setIsTyping(true);
                    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
                    typingTimeoutRef.current = setTimeout(() => {
                        setIsTyping(false);
                        setTypingUser(null);
                    }, 2000);
                } else if (payload.type === 'read_receipt') {
                    setMessages((prev) => prev.map((m) => (m.id === payload.message_id ? {
                        ...m,
                        read_at: payload.read_at
                    } : m)));
                } else if (payload.type === 'booking' && payload.booking) {
                    // Update booking status in real-time
                    setBooking(prev => prev?.id === payload.booking.id ? payload.booking : prev);
                    if (payload.message) {
                        appendMessages([payload.message]);
                    }
                } else if (payload.type === 'warning' && payload.detail) {
                    setSocketError(true);
                }
            };
            socket.onerror = () => setSocketError(true);
            socket.onclose = () => {
                socketRef.current = null;
                setSocketError(true);
                reconnectRef.current = setTimeout(connect, 4000);
            };
        };
        connect();

        return () => {
            if (reconnectRef.current) clearTimeout(reconnectRef.current);
            if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
            socketRef.current?.close();
        };
    }, [appendMessages, wsUrl, user]);

    useEffect(() => {
        if (!socketError) return undefined;
        const interval = setInterval(() => {
            fetchMessages();
        }, 8000);
        return () => clearInterval(interval);
    }, [fetchMessages, socketError]);

    useEffect(() => {
        if (listRef.current) {
            listRef.current.scrollTop = listRef.current.scrollHeight;
        }
    }, [messages]);

    useEffect(() => {
        if (searchParams.get('bid') === '1') {
            setShowBidModal(true);
        }
    }, [searchParams]);

    // Fetch booking if booking ID is in URL
    useEffect(() => {
        if (!bookingId || !tokens?.access) return;

        const fetchBooking = async () => {
            try {
                const res = await fetch(`/api/chat/bookings/${bookingId}/`, {
                    headers: {Authorization: `Bearer ${tokens.access}`},
                });
                if (res.ok) {
                    const data = await res.json();
                    setBooking(data);
                }
            } catch (err) {
                console.error('Failed to fetch booking:', err);
            }
        };

        fetchBooking();
    }, [bookingId, tokens?.access]);

    // Mark unread messages from other user as read when viewing
    useEffect(() => {
        if (!user || !messages.length) return;
        const unreadFromOther = messages.filter(
            (m) => m.sender !== user.id && !m.read_at
        );
        if (unreadFromOther.length > 0 && document.visibilityState === 'visible') {
            // Mark the latest unread message as read (server will handle the rest)
            const latest = unreadFromOther[unreadFromOther.length - 1];
            markAsRead(latest.id);
        }
    }, [messages, user, markAsRead]);

    // Handle visibility change to mark messages read when tab becomes visible
    useEffect(() => {
        const handleVisibility = () => {
            if (document.visibilityState === 'visible' && user && messages.length) {
                const unread = messages.filter((m) => m.sender !== user.id && !m.read_at);
                if (unread.length > 0) {
                    markAsRead(unread[unread.length - 1].id);
                }
            }
        };
        document.addEventListener('visibilitychange', handleVisibility);
        return () => document.removeEventListener('visibilitychange', handleVisibility);
    }, [messages, user, markAsRead]);

    const handleFileChange = (e) => {
        setPendingFiles(Array.from(e.target.files || []));
    };

    const handleInputChange = (e) => {
        setComposerText(e.target.value);
        sendTyping();
    };

    const uploadAttachments = async () => {
        if (!pendingFiles.length) return [];
        const uploadedIds = [];
        setUploading(true);
        try {
            for (const file of pendingFiles) {
                const formData = new FormData();
                formData.append('file', file);
                const res = await fetch(`/api/chat/rooms/${roomId}/attachments/`, {
                    method: 'POST',
                    headers: {
                        ...(tokens?.access ? {Authorization: `Bearer ${tokens.access}`} : {}),
                    },
                    body: formData,
                });
                if (res.ok) {
                    const data = await res.json();
                    uploadedIds.push(data.id);
                }
            }
        } finally {
            setUploading(false);
            setPendingFiles([]);
        }
        return uploadedIds;
    };

    const sendMessage = async (e) => {
        e?.preventDefault();
        const trimmed = composerText.trim();
        const attachments = await uploadAttachments();
        if (!trimmed && attachments.length === 0) return;
        try {
            const res = await fetch(`/api/chat/rooms/${roomId}/messages/`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...(tokens?.access ? {Authorization: `Bearer ${tokens.access}`} : {}),
                },
                body: JSON.stringify({
                    text: trimmed,
                    attachment_ids: attachments,
                }),
            });
            if (!res.ok) throw new Error('Failed to send message.');
            const data = await res.json();
            appendMessages([data]);
            setComposerText('');
        } catch (err) {
            setError(err.message || 'Failed to send message.');
        }
    };

    const handleBidSubmit = (bidData) => {
        setShowBidModal(false);
        // Refresh messages to get the new bid message
        fetchMessages();
    };

    const handleBidAction = async (bidId, action) => {
        if (!bidId || !action) return;
        const body = {};
        if (action === 'accept') body.accept = true;
        if (action === 'decline') body.decline = true;
        const res = await fetch(`/api/chat/rooms/${roomId}/bids/${bidId}/`, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json',
                ...(tokens?.access ? {Authorization: `Bearer ${tokens.access}`} : {}),
            },
            body: JSON.stringify(body),
        });
        if (res.ok) {
            const updated = await res.json();
            setMessages((prev) =>
                prev.map((m) =>
                    m.bid === bidId
                        ? {...m, bid_details: {...(m.bid_details || {}), ...updated}, text: `Bid ${updated.status}`}
                        : m,
                ),
            );
        }
    };

    const renderMessage = (message) => {
        const isMe = message.sender === user?.id;
        const canActOnBid = message.bid_details?.status === 'pending' && user?.id === room?.vendor;
        return <MessageBubble key={message.id} message={message} isMe={isMe} canActOnBid={canActOnBid}
                              onBidAction={handleBidAction}/>;
    };

    if (loading) {
        return (
            <div className="max-w-5xl mx-auto p-4 min-[861px]:m-0 min-[861px]:p-6">
                <p className="text-gray-600">Loading chat…</p>
            </div>
        );
    }

    if (error) {
        return (
            <div className="max-w-5xl mx-auto p-4 min-[861px]:m-0 min-[861px]:p-6">
                <button onClick={() => navigate(-1)} className="text-content-primary text-sm mb-2 flex min-h-control items-center gap-2">
                    <FaArrowLeft/> Back
                </button>
                <p className="text-red-600">{error}</p>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gray-100 min-[861px]:!min-h-0 min-[861px]:flex min-[861px]:flex-1 min-[861px]:flex-col min-[861px]:bg-surface-page">
            <div className="max-w-5xl mx-auto py-4 px-4 space-y-4 min-[861px]:m-0 min-[861px]:flex min-[861px]:min-h-0 min-[861px]:w-full min-[861px]:max-w-none min-[861px]:flex-1 min-[861px]:flex-col min-[861px]:space-y-0 min-[861px]:p-0">
                <div className="flex flex-wrap items-center justify-between gap-3 min-[861px]:border-b min-[861px]:border-line-subtle min-[861px]:bg-surface-card min-[861px]:px-6 min-[861px]:py-3">
                    <div className="flex min-w-0 items-center gap-3">
                        <button onClick={() => navigate(-1)} className="text-content-primary text-sm flex min-h-control items-center gap-2">
                            <FaArrowLeft/> Back
                        </button>
                        <div className="min-w-0 [overflow-wrap:anywhere]">
                            <p className="text-xs text-gray-500 uppercase">Direct Message</p>
                            <h1 className="text-xl font-semibold">{counterpart?.name || 'Chat'}</h1>
                        </div>
                    </div>

                    {/* Booking Context Banner */}
                    {(booking || room?.event_name) && (
                        <div className="flex min-w-0 max-w-full items-center gap-3 px-4 py-2 bg-pink-50 rounded-lg border border-pink-200">
                            <FaCalendarAlt className="text-pink-600" />
                            <div className="min-w-0 text-sm [overflow-wrap:anywhere]">
                                <p className="font-medium text-gray-900">
                                    {booking?.event_name || room?.event_name}
                                </p>
                                {booking && (
                                    <div className="flex flex-wrap items-center gap-2 mt-1">
                                        <BookingStatusBadge status={booking.status} size="sm" />
                                        {booking.bid_amount && (
                                            <span className="text-gray-600">
                                                {booking.currency} {booking.bid_amount}
                                            </span>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </div>
                {socketError && (
                    <div className="p-3 rounded-lg bg-status-waiting-surface text-status-waiting-content text-sm min-[861px]:mx-6 min-[861px]:mt-3">
                        Realtime updates are temporarily unavailable. Your messages are still delivered, and we will
                        refresh periodically. Manually refresh to see the latest if needed.
                    </div>
                )}
                <div className="bg-white rounded-xl shadow border flex flex-col h-[75vh] min-[861px]:h-auto min-[861px]:min-h-0 min-[861px]:flex-1 min-[861px]:rounded-none min-[861px]:border-0 min-[861px]:shadow-none">
                    <div ref={listRef} className="flex-1 overflow-y-auto p-4 space-y-3 bg-gray-50 min-[861px]:bg-surface-page min-[861px]:px-6 min-[861px]:flex min-[861px]:flex-col min-[861px]:[&>*]:shrink-0 min-[861px]:[&>*:first-child]:mt-auto">
                        {messages.map(renderMessage)}
                        {isTyping && typingUser && (
                            <div className="flex justify-start">
                                <div className="bg-gray-200 text-gray-600 px-4 py-2 rounded-2xl text-sm italic">
                                    {typingUser} is typing...
                                </div>
                            </div>
                        )}
                    </div>

                    <form onSubmit={sendMessage} className="border-t bg-white p-3 min-[861px]:px-6">
                        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 sm:flex sm:flex-wrap">
                            <button
                                type="button"
                                className="min-h-control rounded-pill border border-line-control px-4 py-2 text-sm font-semibold hover:bg-gray-50"
                                onClick={() => setShowBidModal(true)}
                            >
                                Request to Book / Bid
                            </button>
                            <label
                                className="flex min-h-control items-center gap-1 rounded-pill border border-line-control px-4 py-2 cursor-pointer hover:bg-gray-50">
                                <FaPaperclip/>
                                <span className="text-sm">Attach</span>
                                <input type="file" className="hidden" multiple onChange={handleFileChange}/>
                            </label>
                            <input
                                type="text"
                                value={composerText}
                                onChange={handleInputChange}
                                placeholder="Type a message..."
                                className="min-w-0 w-full sm:w-auto sm:flex-1 rounded-full border border-line-control px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-line-focus focus:border-line-focus"
                            />
                            <button
                                type="submit"
                                disabled={uploading}
                                className="inline-flex items-center gap-2 px-4 py-3 rounded-full bg-action-primary text-content-inverse font-semibold shadow hover:bg-action-primary-hover transition disabled:opacity-50"
                            >
                                <FaPaperPlane/>
                                Send
                            </button>
                        </div>
                        {pendingFiles.length > 0 && (
                            <p className="text-xs text-gray-600 mt-2">{pendingFiles.length} file(s) ready to upload</p>
                        )}
                    </form>
                </div>
            </div>

            {room && (
                <BidModal
                    room={room}
                    open={showBidModal}
                    onClose={() => setShowBidModal(false)}
                    tokens={tokens}
                    onSubmit={handleBidSubmit}
                />
            )}
        </div>
    );
}