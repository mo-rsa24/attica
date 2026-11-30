import { useRef, useState } from 'react'
import { Alert, Container, TextField, Button, Stack } from '@mui/material'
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
    <Container sx={{ mt: 4 }}>
      <form onSubmit={handleSubmit}>
        <Stack spacing={2} maxWidth={400}>
          {feedback && <Alert severity={feedback.severity} role={feedback.severity === 'success' ? 'status' : 'alert'}>{feedback.message}</Alert>}
          <TextField label="Post text" value={text} onChange={e => setText(e.target.value)} />
          <input type="file" onChange={e => setImage(e.target.files[0])} />
          <Button variant="contained" type="submit" disabled={pending}>{pending ? 'Creating...' : 'Create'}</Button>
        </Stack>
      </form>
    </Container>
  )
}
