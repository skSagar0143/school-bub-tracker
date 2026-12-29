import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { CalendarX, RefreshCw } from 'lucide-react'
import { api, downloadExcelReport, downloadPdfReport } from '../../pages/LegacyPages'
import type { SchoolDriver } from '../../pages/LegacyPages'
import { DateInput, SearchInput, SelectInput, TextArea } from '../../components/ui/FormControls'

type DriverAbsence = {
  id: number
  schoolId: number
  driverId: number
  replacementDriverId: number
  startDate: string
  endDate: string
  reason: string | null
  status: string
  createdAt: string
}

export function DriverAbsencesPage({ token, setError, setNotice }: {
  token: string
  setError: (value: string) => void
  setNotice: (value: string) => void
}) {
  const [absences, setAbsences] = useState<DriverAbsence[]>([])
  const [drivers, setDrivers] = useState<SchoolDriver[]>([])
  const [driverId, setDriverId] = useState('')
  const [replacementDriverId, setReplacementDriverId] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [reason, setReason] = useState('')
  const [search, setSearch] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [absenceRows, driverRows] = await Promise.all([
        api<DriverAbsence[]>('/driver-absences', token),
        api<SchoolDriver[]>('/driver', token),
      ])
      setAbsences(absenceRows)
      setDrivers(driverRows)
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Unable to load driver absence records.')
    } finally {
      setLoading(false)
    }
  }, [token, setError])

  useEffect(() => { void load() }, [load])

  const activeDrivers = drivers.filter(driver => driver.status === 'ACTIVE')
  const replacementOptions = activeDrivers.filter(driver => String(driver.id) !== driverId)
  const driverLabel = (id: number) => {
    const driver = drivers.find(item => item.id === id)
    return driver ? `${driver.firstName} ${driver.lastName || ''} · ${driver.driverCode}`.trim() : `Driver #${id}`
  }
  const filtered = useMemo(() => absences.filter(absence =>
    [driverLabel(absence.driverId), driverLabel(absence.replacementDriverId), absence.startDate,
      absence.endDate, absence.reason, absence.status].filter(Boolean).join(' ').toLowerCase().includes(search.toLowerCase())
  ), [absences, drivers, search])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setNotice('')
    if (!startDate || !endDate) {
      setError('Select both the absence start date and end date.')
      return
    }
    if (!driverId || !replacementDriverId) {
      setError('Select both the absent driver and a replacement driver.')
      return
    }
    if (endDate < startDate) {
      setError('End date cannot be earlier than start date.')
      return
    }
    setSaving(true)
    try {
      await api<DriverAbsence>(`/driver-absences/driver/${driverId}`, token, {
        method: 'POST',
        body: JSON.stringify({
          startDate,
          endDate,
          reason: reason.trim() || null,
          replacementDriverId: Number(replacementDriverId),
        }),
      })
      setNotice('Driver absence recorded and scheduled trips reassigned to the replacement driver.')
      setDriverId('')
      setReplacementDriverId('')
      setStartDate('')
      setEndDate('')
      setReason('')
      setShowForm(false)
      await load()
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Unable to record driver absence.')
    } finally {
      setSaving(false)
    }
  }

  return <>
    {!showForm && <div className="page-intro">
      <div><h2>Driver absences</h2><p>Record driver unavailability and reassign scheduled trips to an active replacement driver.</p></div>
      <div className="page-header-actions">
        <button className="button primary" type="button" onClick={() => setShowForm(true)}><CalendarX size={15}/> Record absence</button>
        <button className="button secondary report-button" type="button" onClick={() => downloadExcelReport('driver-absences-report.xls', 'Driver Absences Report', ['Absent driver', 'Replacement driver', 'Start date', 'End date', 'Reason', 'Status'], filtered.map(absence => [driverLabel(absence.driverId), driverLabel(absence.replacementDriverId), absence.startDate, absence.endDate, absence.reason || '', absence.status]))}>Export Excel</button>
        <button className="button secondary report-button" type="button" onClick={() => downloadPdfReport('Driver Absences Report', ['Absent driver', 'Replacement driver', 'Start date', 'End date', 'Reason', 'Status'], filtered.map(absence => [driverLabel(absence.driverId), driverLabel(absence.replacementDriverId), absence.startDate, absence.endDate, absence.reason || '', absence.status]))}>Export PDF</button>
        <button className="button secondary" type="button" onClick={() => void load()} disabled={loading}><RefreshCw size={14}/> Refresh</button>
      </div>
    </div>}

    {showForm && <div className="record-page-header"><button type="button" className="breadcrumb-back" onClick={() => setShowForm(false)}>Driver absences</button><span>/</span><strong>Record absence</strong></div>}
    {showForm && <section className="panel form-panel">
      <form onSubmit={submit}>
        <div className="form-grid">
          <label className="field"><span>Absent driver *</span><SelectInput required value={driverId} onChange={event => { setDriverId(event.target.value); setReplacementDriverId('') }}><option value="">Select active driver</option>{activeDrivers.map(driver => <option key={driver.id} value={driver.id}>{driver.firstName} {driver.lastName || ''} · {driver.driverCode}</option>)}</SelectInput></label>
          <label className="field"><span>Replacement driver *</span><SelectInput required value={replacementDriverId} onChange={event => setReplacementDriverId(event.target.value)}><option value="">Select replacement driver</option>{replacementOptions.map(driver => <option key={driver.id} value={driver.id}>{driver.firstName} {driver.lastName || ''} · {driver.driverCode}</option>)}</SelectInput></label>
          <label className="field"><span>Start date *</span><DateInput value={startDate} onChange={setStartDate}/></label>
          <label className="field"><span>End date *</span><DateInput value={endDate} onChange={setEndDate}/></label>
          <label className="field field-wide"><span>Reason</span><TextArea rows={3} maxLength={500} value={reason} onChange={event => setReason(event.target.value)} placeholder="Optional reason for the absence"/></label>
        </div>
        <p className="footnote">Scheduled trips in this date range will be transferred to the replacement driver. An absence cannot be recorded while the original driver has an in-progress trip in the selected range.</p>
        <div className="form-actions"><button type="button" className="button secondary" onClick={() => setShowForm(false)}>Cancel</button><button type="submit" className="button primary" disabled={saving || !activeDrivers.length}>{saving ? 'Saving…' : 'Record absence and reassign trips'}</button></div>
      </form>
    </section>}

    {!showForm && <section className="panel">
      <div className="panel-heading"><div><span className="section-kicker">STAFF AVAILABILITY</span><h3>Absence history</h3></div><span className="count-label">{filtered.length} records</span></div>
      <div className="table-toolbar"><SearchInput value={search} onChange={event => setSearch(event.target.value)} placeholder="Search drivers, dates or reason…"/></div>
      <div className="table-wrap"><table><thead><tr><th>Absent driver</th><th>Replacement</th><th>Start date</th><th>End date</th><th>Reason</th><th>Status</th></tr></thead><tbody>
        {filtered.map(absence => <tr key={absence.id}><td>{driverLabel(absence.driverId)}</td><td>{driverLabel(absence.replacementDriverId)}</td><td>{absence.startDate}</td><td>{absence.endDate}</td><td>{absence.reason || '—'}</td><td><span className={`status-pill ${absence.status === 'ACTIVE' ? 'active' : 'pending'}`}>{absence.status}</span></td></tr>)}
        {!loading && filtered.length === 0 && <tr><td colSpan={6} className="empty-cell">No driver absence records found.</td></tr>}
        {loading && <tr><td colSpan={6} className="empty-cell">Loading absence records…</td></tr>}
      </tbody></table></div>
    </section>}
  </>
}
