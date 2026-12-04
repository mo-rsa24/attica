import {useParams} from 'react-router-dom';
import useIsDesktop from '../utils/useIsDesktop';
import DirectMessagePage from './DirectMessagePage.jsx';
import MessageInboxPage from './MessageInboxPage.jsx';
import './message-inbox.css';

/*
 * /dm and /dm/:roomId. A phone shows the list or one conversation. A desktop keeps
 * the list on screen with the open conversation beside it. The conversation is
 * keyed by its room, so nothing from one room shows in the next.
 */
export default function MessagesPage() {
    const {roomId} = useParams();
    const isDesktop = useIsDesktop();

    if (!isDesktop) {
        return roomId ? <DirectMessagePage key={roomId}/> : <MessageInboxPage/>;
    }
    return (
        <div className="dm-split design-root">
            <MessageInboxPage selectedId={roomId}/>
            <section className="dm-pane" aria-label="Conversation">
                {roomId
                    ? <DirectMessagePage key={roomId}/>
                    : <p className="dm-none">Open an existing conversation.</p>}
            </section>
        </div>
    );
}
