import type { FormEvent } from 'react'
import { PasswordInput } from '../../components/ui/FormControls'

export function LoginPage({ loginId, password, setLoginId, setPassword, onSubmit, busy }: {
  loginId: string; password: string; setLoginId: (value: string) => void; setPassword: (value: string) => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void; busy: boolean
}) {
  return <main className="login-screen">
    <section className="login-card">
      <div className="login-brand"><span className="brand-mark">SR</span><div><strong>SchoolRoute</strong><small>SCHOOL BUS MANAGEMENT</small></div></div>
      <div className="login-heading"><span className="section-kicker">WELCOME BACK</span><h1>Sign in to your workspace</h1><p>Use the account credentials provided by your school administrator.</p></div>
      <form onSubmit={onSubmit} className="login-form">
        <label className="field"><span>Login ID or Email</span><input type="text" autoComplete="username" required value={loginId} onChange={e => setLoginId(e.target.value)} placeholder="Enter your Login ID or email" /></label>
        <label className="field"><span>Password</span><PasswordInput type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} placeholder="Enter your password" /></label>
        <button className="button primary login-button" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
      <p className="login-footnote">Your available menus and landing page are loaded securely from the server after sign in.</p>
    </section>
  </main>
}
