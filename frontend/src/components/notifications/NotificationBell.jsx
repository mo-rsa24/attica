import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { FaBell } from 'react-icons/fa';
import { useNotifications } from './useNotifications';
import NotificationsModal from './NotificationsModal';
import { focusRing } from '../ui/classes';

export default function NotificationBell({ variant = 'icon' }) {
    const [modalOpen, setModalOpen] = useState(false);
    const { notifications, unreadCount, markAsRead, markAllAsRead, loading } = useNotifications();

    return (
        <>
            {variant === 'pill' ? (
                <button
                    type="button"
                    onClick={() => setModalOpen(true)}
                    className={`inline-flex min-h-control flex-none items-center gap-inline rounded-pill border border-line-subtle bg-surface-card pl-4 text-label text-content-body transition-colors duration-state ease-standard hover:bg-surface-muted ${unreadCount > 0 ? 'pr-2.5' : 'pr-4'} ${focusRing}`}
                    aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'}
                >
                    <FaBell aria-hidden="true" className="h-4 w-4" />
                    Notifications
                    {unreadCount > 0 && (
                        <span aria-hidden="true" className="inline-flex h-6 min-w-6 items-center justify-center rounded-pill bg-action-danger px-1.5 text-caption text-content-inverse">
                            {unreadCount > 99 ? '99+' : unreadCount}
                        </span>
                    )}
                </button>
            ) : (
                <button
                    onClick={() => setModalOpen(true)}
                    className={`relative inline-flex h-control w-control items-center justify-center rounded-pill text-content-muted transition-colors duration-state ease-standard hover:bg-surface-muted hover:text-content-primary ${focusRing}`}
                    aria-label="Notifications"
                >
                    <FaBell aria-hidden="true" className="h-5 w-5" />
                    {unreadCount > 0 && (
                        <span className="absolute right-0 top-0 flex h-5 w-5 items-center justify-center rounded-pill bg-action-danger text-caption text-content-inverse">
                            {unreadCount > 99 ? '99+' : unreadCount}
                        </span>
                    )}
                </button>
            )}

            {/* On the page root, so the dialog covers the rail and the top strip. */}
            {createPortal(
                <div className="design-root contents">
                    <NotificationsModal
                        isOpen={modalOpen}
                        onClose={() => setModalOpen(false)}
                        notifications={notifications}
                        unreadCount={unreadCount}
                        loading={loading}
                        markAsRead={markAsRead}
                        markAllAsRead={markAllAsRead}
                    />
                </div>,
                document.getElementById('root') || document.body,
            )}
        </>
    );
}
