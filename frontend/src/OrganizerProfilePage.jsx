import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import useAxios from './utils/useAxios';
import { useAuth } from './AuthContext';
import './organizer-profile.css';

const formatTimeAgo = (dateString) => {
    if (!dateString) return '';
    const seconds = Math.floor((Date.now() - new Date(dateString).getTime()) / 1000);
    if (seconds < 60) return `${seconds}s ago`;
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    return `${days}d ago`;
};

export default function OrganizerProfilePage() {
    const { id } = useParams();
    const { user } = useAuth();
    const api = useAxios();

    const [profile, setProfile] = useState(null);
    const [posts, setPosts] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState('');

    const isOwnProfile = user?.id && profile && Number(user.id) === Number(profile.id);

    useEffect(() => {
        const load = async () => {
            setIsLoading(true);
            setError('');
            try {
                const [profileRes, postsRes] = await Promise.all([
                    api.get(`/api/accounts/users/${id}/`),
                    api.get('/api/accounts/social-posts/', { params: { user_id: id, limit: 20 } }),
                ]);
                setProfile(profileRes.data);
                const postsData = postsRes.data;
                setPosts(Array.isArray(postsData?.results) ? postsData.results : Array.isArray(postsData) ? postsData : []);
            } catch {
                setError('Could not load this profile.');
            } finally {
                setIsLoading(false);
            }
        };
        load();
    }, [id, api]);

    if (isLoading) {
        return (
            <div className="organizer-profile">
                <div className="op-banner" aria-hidden="true" />
                <div className="op-column op-state" role="status">
                    <h1>Organizer profile</h1>
                    <p>Loading profile…</p>
                </div>
            </div>
        );
    }

    if (error || !profile) {
        return (
            <div className="organizer-profile">
                <div className="op-banner" aria-hidden="true" />
                <div className="op-column op-state">
                    <h1>Organizer profile</h1>
                    <p role="alert">{error || 'Profile not found.'}</p>
                    <Link to="/" className="op-button">Back to home</Link>
                </div>
            </div>
        );
    }

    const displayName = profile.first_name
        ? `${profile.first_name}${profile.last_name ? ` ${profile.last_name}` : ''}`
        : profile.username;

    const roleLabels = (profile.roles || []).map(r =>
        r.toLowerCase().split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
    );

    const normalizeImageUrl = (url) => {
        if (!url) return '';
        if (url.startsWith('http') || url.startsWith('/')) return url;
        return `/media/${url}`;
    };

    const portrait = normalizeImageUrl(profile.profile_picture);
    return (
        <div className="organizer-profile">
            <div className="op-banner" aria-hidden="true" />
            <div className="op-column">
                <header className="op-header">
                    <ProfileAvatar key={portrait} src={portrait} name={displayName} />
                    <div className="op-identity">
                        <h1>{displayName}</h1>
                        <p className="op-handle">@{profile.username}</p>
                        {roleLabels.length > 0 && <ul className="op-roles" aria-label="Roles">
                            {roleLabels.map(r => <li key={r}>{r}</li>)}
                        </ul>}
                    </div>
                    {isOwnProfile && <Link to="/profile/edit" className="op-button op-edit">Edit profile</Link>}
                </header>
                <section className="op-posts" aria-labelledby="organizer-posts-heading">
                    <h2 id="organizer-posts-heading">Posts</h2>
                    {posts.length === 0 ? <div className="op-empty" role="status">No posts yet.</div> : (
                        <div className="op-feed">
                            {posts.map(post => (
                                <article key={post.id} className="op-post">
                                    <header className="op-post-author">
                                        <ProfileAvatar key={portrait} src={portrait} name={displayName} small />
                                        <div><h3>{displayName}</h3><p className="op-time">{formatTimeAgo(post.created_at)}</p></div>
                                    </header>
                                    <p className="op-post-text">{post.text}</p>
                                    {post.image && <div className="op-post-image"><img src={post.image} alt="Post" /></div>}
                                    <footer className="op-post-counts">
                                        <span>{post.like_count || 0} likes</span><span>{post.comment_count || 0} comments</span>
                                    </footer>
                                </article>
                            ))}
                        </div>
                    )}
                </section>
            </div>
        </div>
    );
}

function ProfileAvatar({ src, name, small = false }) {
    const [failed, setFailed] = useState(false);
    return (
        <span className={`op-avatar${small ? ' op-avatar--small' : ''}`}>
            {src && !failed ? <img src={src} alt={name} onError={() => setFailed(true)} /> : (
                <span role="img" aria-label={name}>{name?.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase() || 'U'}</span>
            )}
        </span>
    );
}
