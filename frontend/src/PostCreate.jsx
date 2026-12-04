import { useRef, useState } from 'react'
import { Alert } from '@mui/material'
import './post-create.css'
import { useAuth } from './AuthContext';

export default function PostCreate() {
  const { tokens } = useAuth()
  const [text, setText] = useState('')
  const [image, setImage] = useState(null)
  const submitting = useRef(false)
  const [pending, setPending] = useState(false)
  const [feedback, setFeedback] = useState(null)

  const handleSubmit = async e => {
    e.preventDefault()
    if (submitting.current) return
    submitting.current = true
    setPending(true)
    setFeedback(null)
    try {
      const formData = new FormData()
      if (image) formData.append('image', image)
      formData.append('text', text)
      const response = await fetch('/api/accounts/social-posts/', {
        method: 'POST',
        headers: tokens ? { Authorization: `Bearer ${tokens.access}` } : {},
        body: formData
      })
      if (!response.ok) {
        setFeedback({ severity: 'error', message: 'Could not create your post. Your text has been kept. Please try again.' })
        return
      }
      setFeedback({ severity: 'success', message: 'Post created successfully.' })
    } catch {
      setFeedback({ severity: 'error', message: 'Could not confirm whether your post was created. Your text has been kept. Check your posts before trying again.' })
    } finally {
      submitting.current = false
      setPending(false)
    }
  }

  return (
    <main className="post-create">
      <div className="post-create__wrap">
        <header className="post-create__heading">
          <p className="post-create__eyebrow">Your Attica account</p>
          <h1>Create a post</h1>
          <p>Share an update, an idea, or a moment worth remembering.</p>
        </header>
        <form className="post-create__card" onSubmit={handleSubmit} aria-label="Create a post">
          <div className="post-create__intro">
            <span className="post-create__mark" aria-hidden="true">✦</span>
            <div><h2>What’s new?</h2><p>A few words can start a conversation.</p></div>
          </div>
          {feedback && <Alert severity={feedback.severity} role={feedback.severity === 'success' ? 'status' : 'alert'}>{feedback.message}</Alert>}
          <div className="post-create__field">
            <label htmlFor="post-create-text">Post text</label>
            <textarea id="post-create-text" rows={7} value={text} onChange={e => setText(e.target.value)} placeholder="What would you like to share?" />
          </div>
          <div className="post-create__attachment">
            <label htmlFor="post-create-image">Add an image <span>Optional</span></label>
            <p id="post-create-image-help">Give your update a little more context with an image.</p>
            <input id="post-create-image" type="file" aria-describedby="post-create-image-help" onChange={e => setImage(e.target.files[0])} />
          </div>
          <footer className="post-create__footer">
            <p>Posting from your Attica account</p>
            <button type="submit" disabled={pending} aria-busy={pending}>{pending ? 'Creating...' : 'Create'}</button>
          </footer>
        </form>
      </div>
    </main>
  )
}
