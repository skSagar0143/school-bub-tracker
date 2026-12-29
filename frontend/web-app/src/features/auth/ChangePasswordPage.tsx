import { useState } from 'react'
import type { FormEvent } from 'react'
import { KeyRound, ShieldCheck } from 'lucide-react'
import { api } from '../../pages/LegacyPages'

export function ChangePasswordPage({ token, setError, setNotice }: {
  token: string
  setError: (value: string) => void
  setNotice: (value: string) => void
}) {
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [saving, setSaving] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.')
      return
    }
    if (newPassword.length < 6) {
      setError('New password must contain at least 6 characters.')
      return
    }
    setSaving(true)
    try {
      await api<void>('/auth/change-password', token, {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setNotice('Your password has been changed successfully.')
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Unable to change password.')
    } finally {
      setSaving(false)
    }
  }

  return <>
    <div className="page-intro"><div><h2>Change password</h2><p>Update the password for your signed-in account.</p></div></div>
    <section className="panel change-password-panel">
      <div className="panel-heading"><div><span className="section-kicker">ACCOUNT SECURITY</span><h3><ShieldCheck size={17}/> Password settings</h3></div></div>
      <form className="change-password-form" onSubmit={submit}>
        <label>Current password<input type="password" autoComplete="current-password" required value={currentPassword} onChange={event => setCurrentPassword(event.target.value)} /></label>
        <label>New password<input type="password" autoComplete="new-password" minLength={6} maxLength={100} required value={newPassword} onChange={event => setNewPassword(event.target.value)} /></label>
        <label>Confirm new password<input type="password" autoComplete="new-password" minLength={6} maxLength={100} required value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} /></label>
        <p className="footnote"><KeyRound size={14}/> Choose a unique password that you do not use for another account.</p>
        <button className="button primary" type="submit" disabled={saving}>{saving ? 'Updating…' : 'Update password'}</button>
      </form>
    </section>
  </>
}
