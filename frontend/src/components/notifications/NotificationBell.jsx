import React, { useState } from 'react';
import { FaBell } from 'react-icons/fa';
import { useNotifications } from './useNotifications';
import NotificationsModal from './NotificationsModal';
import { focusRing } from '../ui/classes';

export default function NotificationBell() {
    const [modalOpen, setModalOpen] = useState(false);
    const { notifications, unreadCount, markAsRead, markAllAsRead, loading } = useNotifications();

    return (
        <>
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

            <NotificationsModal
                isOpen={modalOpen}
                onClose={() => setModalOpen(false)}
                notifications={notifications}
                unreadCount={unreadCount}
                loading={loading}
                markAsRead={markAsRead}
                markAllAsRead={markAllAsRead}
            />
        </>
    );
}
