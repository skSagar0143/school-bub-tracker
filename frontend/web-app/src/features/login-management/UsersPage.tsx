import { useCallback, useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { KeyRound, MoreVertical, RefreshCw, UserPlus, UserRoundCheck, UserRoundX } from 'lucide-react'
import { api } from '../../pages/LegacyPages'

type Account = {
  id: string
  fullName: string
  email: string | null
  loginId: string | null
  displayPassword: string | null
  role: 'STUDENT' | 'DRIVER' | 'PARENT'
  enabled: boolean
  createdAt: string
}
type ResetResult = { loginId: string | null; temporaryPassword: string }

export function UsersPage({ token, setError, setNotice }: {
  token: string
  setError: (value: string) => void
  setNotice: (value: string) => void
}) {
  const [role, setRole] = useState<'STUDENT' | 'DRIVER' | 'PARENT'>('STUDENT')
  const [parentName, setParentName] = useState('')
  const [parentEmail, setParentEmail] = useState('')
  const [parentPassword, setParentPassword] = useState('')
  const [creatingParent, setCreatingParent] = useState(false)
  const [rows, setRows] = useState<Account[]>([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [openActionId, setOpenActionId] = useState<string | null>(null)
  const [actionMenuPosition, setActionMenuPosition] = useState<{ top: number; left: number } | null>(null)
  const actionDropdownRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!openActionId) return

    function handleOutsideClick(event: PointerEvent) {
      const target = event.target
      if (!(target instanceof Element)) return
      if (target.closest('.row-action-trigger')) return
      if (actionDropdownRef.current?.contains(target)) return
      setOpenActionId(null)
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpenActionId(null)
    }

    document.addEventListener('pointerdown', handleOutsideClick)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handleOutsideClick)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [openActionId])

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setRows(await api<Account[]>(`/user?role=${role}`, token))
      setSelectedIds([])
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Unable to load user accounts.')
    } finally { setLoading(false) }
  }, [role, token, setError])

  useEffect(() => { void load() }, [load])

  async function createParentAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setCreatingParent(true)
    try {
      await api('/user', token, { method: 'POST', body: JSON.stringify({ fullName: parentName.trim(), email: parentEmail.trim(), password: parentPassword, role: 'PARENT' }) })
      setNotice('Parent account created. The parent can sign in using this email and password.')
      setParentName(''); setParentEmail(''); setParentPassword('')
      await load()
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Unable to create parent account.')
    } finally { setCreatingParent(false) }
  }

  async function toggleStatus(account: Account) {
    setBusyId(account.id)
    try {
      await api<Account>(`/user/${account.id}/status`, token, {
        method: 'PATCH', body: JSON.stringify({ enabled: !account.enabled }),
      })
      setNotice(account.enabled ? 'Account deactivated.' : 'Account activated.')
      await load()
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Unable to update account status.')
    } finally { setBusyId(null); setOpenActionId(null) }
  }

  async function resetPassword(account: Account) {
    setBusyId(account.id)
    try {
      await api<ResetResult>(`/user/${account.id}/reset-password`, token, { method: 'POST' })
      setNotice('Password reset successfully. The new password is shown in the Password column.')
      await load()
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Unable to reset password.')
    } finally { setBusyId(null); setOpenActionId(null) }
  }

  const allSelected = rows.length > 0 && rows.every(row => selectedIds.includes(row.id))
  return <>
    <div className="page-intro">
      <div><h2>Users</h2><p>Manage student, driver and parent login accounts.</p></div>
      <button className="button secondary" onClick={() => void load()} disabled={loading}><RefreshCw size={14}/> Refresh</button>
    </div>
    <section className="panel">
      <div className="panel-heading">
        <div><span className="section-kicker">ACCOUNT DIRECTORY</span><h3>Login accounts <small className="count-label">{rows.length}</small></h3></div>
        <div className="account-role-selector" role="tablist" aria-label="Filter login accounts">
          <button type="button" role="tab" aria-selected={role === 'STUDENT'} className={role === 'STUDENT' ? 'active' : ''} onClick={() => setRole('STUDENT')}>Students</button>
          <button type="button" role="tab" aria-selected={role === 'DRIVER'} className={role === 'DRIVER' ? 'active' : ''} onClick={() => setRole('DRIVER')}>Drivers</button>
          <button type="button" role="tab" aria-selected={role === 'PARENT'} className={role === 'PARENT' ? 'active' : ''} onClick={() => setRole('PARENT')}>Parents</button>
        </div>
      </div>
      {role === 'PARENT' && <form className="parent-account-form" onSubmit={createParentAccount}>
        <div><strong>Create parent account</strong><p>Use the exact email saved in the child's Parent Email field.</p></div>
        <label>Parent name<input required maxLength={120} value={parentName} onChange={event => setParentName(event.target.value)} placeholder="Full name" /></label>
        <label>Parent email<input required type="email" maxLength={180} value={parentEmail} onChange={event => setParentEmail(event.target.value)} placeholder="parent@example.com" /></label>
        <label>Temporary password<input required type="password" minLength={8} maxLength={72} value={parentPassword} onChange={event => setParentPassword(event.target.value)} placeholder="At least 8 characters" /></label>
        <button className="button primary" type="submit" disabled={creatingParent}><UserPlus size={14}/>{creatingParent ? 'Creating…' : 'Create parent'}</button>
      </form>}
      <div className="table-wrap">
        <table className="data-table">
          <thead><tr>
            <th className="select-column"><input className="record-select-checkbox" type="checkbox" aria-label="Select all accounts" checked={allSelected} onChange={event => setSelectedIds(event.target.checked ? rows.map(row => row.id) : [])}/></th>
            <th className="row-actions-heading"></th><th>Name</th><th>{role === 'PARENT' ? 'Email / Login' : 'Login ID'}</th><th>Password</th>
          </tr></thead>
          <tbody>
            {rows.map(account => <tr key={account.id}>
              <td className="select-column"><input className="record-select-checkbox" type="checkbox" aria-label={`Select ${account.fullName}`} checked={selectedIds.includes(account.id)} onChange={event => setSelectedIds(current => event.target.checked ? [...current, account.id] : current.filter(id => id !== account.id))}/></td>
              <td className="row-actions-cell">
                <div className="row-action-menu">
                  <button type="button" className="row-action-trigger" aria-label={`Actions for ${account.fullName}`} aria-haspopup="true" aria-expanded={openActionId === account.id} onClick={event => {
                    if (openActionId === account.id) {
                      setOpenActionId(null)
                      return
                    }
                    const rect = event.currentTarget.getBoundingClientRect()
                    setActionMenuPosition({
                      top: Math.min(rect.bottom + 6, window.innerHeight - 112),
                      left: Math.max(8, Math.min(rect.left, window.innerWidth - 190)),
                    })
                    setOpenActionId(account.id)
                  }}><MoreVertical size={18}/></button>
                </div>
              </td>
              <td><strong>{account.fullName}</strong><div className="student-subtext">{account.enabled ? 'Active' : 'Deactivated'}</div></td>
              <td><code>{role === 'PARENT' ? (account.email || '—') : (account.loginId || '—')}</code></td>
              <td><code>{account.displayPassword || '######'}</code></td>
            </tr>)}
            {!loading && rows.length === 0 && <tr><td colSpan={5} className="empty-cell">No {role.toLowerCase()} login accounts have been created yet.</td></tr>}
            {loading && <tr><td colSpan={5} className="empty-cell">Loading accounts…</td></tr>}
          </tbody>
        </table>
      </div>
    </section>
    {openActionId && actionMenuPosition && (() => {
      const account = rows.find(row => row.id === openActionId)
      if (!account) return null
      return createPortal(
        <div
          ref={actionDropdownRef}
          className="row-action-dropdown"
          role="menu"
          style={{ position: 'fixed', top: actionMenuPosition.top, left: actionMenuPosition.left, zIndex: 10000 }}
        >
          <button type="button" role="menuitem" disabled={busyId === account.id} onClick={() => void resetPassword(account)}><KeyRound size={14}/> Reset password</button>
          <button type="button" role="menuitem" disabled={busyId === account.id} onClick={() => void toggleStatus(account)}>{account.enabled ? <UserRoundX size={14}/> : <UserRoundCheck size={14}/>} {account.enabled ? 'Deactivate' : 'Activate'}</button>
        </div>,
        document.body
      )
    })()}
  </>
}
