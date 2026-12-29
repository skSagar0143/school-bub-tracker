import { PortalActionMenu } from '../../components/ui/PortalActionMenu'
import type { FormEvent } from 'react'
import { api } from '../../pages/LegacyPages'
import { useCallback, useEffect, useState } from 'react'
import type { School, SchoolDriver, SchoolDriverForm } from '../../pages/LegacyPages'
import { emptySchoolDriver, downloadExcelReport, downloadPdfReport } from '../../pages/LegacyPages'
import { RefreshCw, UserRound } from 'lucide-react'
import { TextInput, EmailInput, PhoneInput, DateInput, SearchInput, SelectInput, TextArea } from '../../components/ui/FormControls'

export function DriversPage({ token, setError, setNotice }: { token: string; setError: (value: string) => void; setNotice: (value: string) => void }) {
  const [drivers, setDrivers] = useState<SchoolDriver[]>([])
  const [schools, setSchools] = useState<School[]>([])
  const [form, setForm] = useState<SchoolDriverForm>(emptySchoolDriver)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [generatedCredentials, setGeneratedCredentials] = useState<Array<{ fullName: string; loginId: string; temporaryPassword: string }>>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [selectedDriverIds, setSelectedDriverIds] = useState<number[]>([])
  const [openActionMenuId, setOpenActionMenuId] = useState<number | null>(null)
  const [absenceDriver, setAbsenceDriver] = useState<SchoolDriver | null>(null)
  const [absenceStartDate, setAbsenceStartDate] = useState('')
  const [absenceEndDate, setAbsenceEndDate] = useState('')
  const [absenceReason, setAbsenceReason] = useState('')
  const [replacementDriverId, setReplacementDriverId] = useState<number | ''>('')
  const [absenceHistory, setAbsenceHistory] = useState<Array<{ id: number; startDate: string; endDate: string; reason: string | null; status: string; replacementDriverId: number | null }>>([])
  const [absenceBusy, setAbsenceBusy] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [driverRows, schoolRows] = await Promise.all([
        api<SchoolDriver[]>('/driver', token),
        api<School[]>('/school', token).catch(() => [] as School[]),
      ])
      setDrivers(driverRows)
      setSelectedDriverIds(current => current.filter(id => driverRows.some(driver => driver.id === id && String(driver.status).toUpperCase() === 'ACTIVE' && !driver.userId)))
      setSchools(schoolRows)
      setForm(current => current.schoolId || !schoolRows.length ? current : { ...current, schoolId: schoolRows[0].id })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load drivers.')
    } finally {
      setLoading(false)
    }
  }, [token, setError])

  useEffect(() => { void load() }, [load])

  const filteredDrivers = drivers.filter(driver =>
    [driver.driverCode, driver.firstName, driver.lastName, driver.phone, driver.email, driver.licenseNumber]
      .filter(Boolean).join(' ').toLowerCase().includes(search.toLowerCase())
  )


  const selectableDrivers = filteredDrivers.filter(driver => String(driver.status).toUpperCase() === 'ACTIVE' && !driver.userId)

  async function createSelectedLogins() {
    const selected = drivers.filter(driver => selectedDriverIds.includes(driver.id) && driver.status === 'ACTIVE' && !driver.userId)
    if (!selected.length) { setError('Select active drivers without an existing login account.'); return }
    setBusy(true); setError(''); setNotice('')
    try {
      const result = await api<Array<{ fullName: string; loginId: string; temporaryPassword: string }>>('/user/login-accounts/generate', token, {
        method: 'POST', body: JSON.stringify({ studentIds: [], driverIds: selected.map(driver => driver.id) }),
      })
      setGeneratedCredentials(result)
      setSelectedDriverIds([])
      setNotice('Login created successfully.')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create driver login accounts.')
    } finally { setBusy(false) }
  }

  function openCreateForm() {
    setEditingId(null)
    setForm({ ...emptySchoolDriver, schoolId: schools[0]?.id || 0 })
    setShowForm(true)
  }

  function editDriver(driver: SchoolDriver) {
    setEditingId(driver.id)
    setForm({
      schoolId: driver.schoolId, driverCode: driver.driverCode, firstName: driver.firstName,
      lastName: driver.lastName || '', dateOfBirth: driver.dateOfBirth || '', gender: driver.gender || '',
      phone: driver.phone, alternatePhone: driver.alternatePhone || '', email: driver.email || '',
      address: driver.address || '', city: driver.city || '', state: driver.state || '',
      pincode: driver.pincode || '', licenseNumber: driver.licenseNumber, licenseType: driver.licenseType || '',
      licenseExpiryDate: driver.licenseExpiryDate || '', joiningDate: driver.joiningDate || '',
      emergencyContactName: driver.emergencyContactName || '',
      emergencyContactPhone: driver.emergencyContactPhone || '',
    })
    setShowForm(true)
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true); setError(''); setNotice('')
    try {
      const payload = {
        ...form,
        schoolId: Number(form.schoolId),
        lastName: form.lastName || null,
        dateOfBirth: form.dateOfBirth || null,
        gender: form.gender || null,
        alternatePhone: form.alternatePhone || null,
        email: form.email || null,
        address: form.address || null,
        city: form.city || null,
        state: form.state || null,
        pincode: form.pincode || null,
        licenseType: form.licenseType || null,
        licenseExpiryDate: form.licenseExpiryDate || null,
        joiningDate: form.joiningDate || null,
        emergencyContactName: form.emergencyContactName || null,
        emergencyContactPhone: form.emergencyContactPhone || null,
      }
      await api<SchoolDriver>(editingId ? `/driver/${editingId}` : '/driver', token, {
        method: editingId ? 'PUT' : 'POST',
        body: JSON.stringify(payload),
      })
      setNotice(editingId ? 'Driver details updated successfully.' : 'Driver added successfully.')
      setShowForm(false); setEditingId(null); setForm(emptySchoolDriver)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save driver.')
    } finally {
      setBusy(false)
    }
  }

  async function openAbsenceForm(driver: SchoolDriver) {
    setAbsenceDriver(driver)
    setAbsenceStartDate('')
    setAbsenceEndDate('')
    setAbsenceReason('')
    setReplacementDriverId('')
    try {
      const rows = await api<Array<{ id: number; startDate: string; endDate: string; reason: string | null; status: string; replacementDriverId: number | null }>>(
        `/driver-absences/driver/${driver.id}`, token)
      setAbsenceHistory(rows)
    } catch (err) {
      setAbsenceHistory([])
      setError(err instanceof Error ? err.message : 'Unable to load driver absence history.')
    }
  }

  async function submitAbsence(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!absenceDriver) return
    setAbsenceBusy(true)
    setError(''); setNotice('')
    try {
      if (!replacementDriverId) {
        setError('Select an active replacement driver before saving this absence.')
        return
      }
      await api('/driver-absences/driver/' + absenceDriver.id, token, {
        method: 'POST',
        body: JSON.stringify({
          schoolId: absenceDriver.schoolId,
          startDate: absenceStartDate,
          endDate: absenceEndDate,
          reason: absenceReason.trim() || null,
          replacementDriverId: Number(replacementDriverId),
        }),
      })
      setNotice(`${absenceDriver.firstName} ${absenceDriver.lastName || ''} marked absent for the selected dates.`.trim())
      const rows = await api<Array<{ id: number; startDate: string; endDate: string; reason: string | null; status: string; replacementDriverId: number | null }>>(
        `/driver-absences/driver/${absenceDriver.id}`, token)
      setAbsenceHistory(rows)
      setAbsenceStartDate('')
      setAbsenceEndDate('')
      setAbsenceReason('')
      setReplacementDriverId('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to mark driver absent.')
    } finally {
      setAbsenceBusy(false)
    }
  }

  async function deleteDriver(driver: SchoolDriver) {
    if (!window.confirm(`Deactivate driver ${driver.firstName} ${driver.lastName || ''}? Historical transport records will be preserved.`)) return
    setError(''); setNotice('')
    try {
      await api<void>(`/driver/${driver.id}`, token, { method: 'DELETE' })
      setNotice('Driver deactivated successfully.')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to deactivate driver.')
    }
  }

  return <>
    {!showForm && <div className="page-intro">
      <div><h2>Driver management</h2><p>Add, update and manage driver profiles and driving licence details.</p></div>
      <div className="page-header-actions">
        <button className="button primary" onClick={openCreateForm}><UserRound size={15} /> Add Driver</button>
        <button className="button secondary" disabled={!selectedDriverIds.length || busy} onClick={() => void createSelectedLogins()}><UserRound size={15}/> Create Login ({selectedDriverIds.length})</button>
        <button className="button secondary" onClick={() => void load()} disabled={loading}><RefreshCw size={14} /> Refresh</button>
      </div>
    </div>}
    {showForm && <div className="record-page-header"><button type="button" className="breadcrumb-back" onClick={() => { setShowForm(false); setEditingId(null) }}>Drivers</button><span>/</span><strong>{editingId ? 'Update driver' : 'Add driver'}</strong></div>}

    {showForm && <section className="panel form-panel">
      <form onSubmit={submit}>
        <div className="form-grid">
          <label className="field"><span>School *</span><SelectInput required value={form.schoolId || ''} onChange={e => setForm({ ...form, schoolId: Number(e.target.value) })}><option value="">Select school</option>{schools.map(school => <option key={school.id} value={school.id}>{school.name} ({school.code})</option>)}</SelectInput></label>
          <label className="field"><span>Driver code *</span><TextInput required maxLength={50} value={form.driverCode} onChange={e => setForm({ ...form, driverCode: e.target.value.toUpperCase() })} placeholder="e.g. DRV-001" /></label>
          <label className="field"><span>First name *</span><TextInput required maxLength={100} value={form.firstName} onChange={e => setForm({ ...form, firstName: e.target.value })} /></label>
          <label className="field"><span>Last name *</span><TextInput required maxLength={100} value={form.lastName} onChange={e => setForm({ ...form, lastName: e.target.value })} /></label>
          <label className="field"><span>Date of birth</span><DateInput value={form.dateOfBirth || ''} onChange={value => setForm({ ...form, dateOfBirth: value })} /></label>
          <label className="field"><span>Gender</span><SelectInput value={form.gender || ''} onChange={e => setForm({ ...form, gender: e.target.value })}><option value="">Select gender</option><option value="MALE">Male</option><option value="FEMALE">Female</option><option value="OTHER">Other</option></SelectInput></label>
          <label className="field"><span>Phone *</span><PhoneInput required maxLength={20} value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} placeholder="Primary mobile number" /></label>
          <label className="field"><span>Alternate phone</span><PhoneInput maxLength={20} value={form.alternatePhone || ''} onChange={e => setForm({ ...form, alternatePhone: e.target.value })} /></label>
          <label className="field"><span>Email</span><EmailInput maxLength={150} value={form.email || ''} onChange={e => setForm({ ...form, email: e.target.value })} /></label>
          <label className="field"><span>Driving licence number *</span><TextInput required maxLength={50} value={form.licenseNumber} onChange={e => setForm({ ...form, licenseNumber: e.target.value.toUpperCase() })} placeholder="Enter licence number" /></label>
          <label className="field"><span>Licence type</span><SelectInput value={form.licenseType || ''} onChange={e => setForm({ ...form, licenseType: e.target.value })}><option value="">Select licence type</option><option value="LMV">LMV</option><option value="HMV">HMV</option><option value="TRANSPORT">Transport</option><option value="HEAVY_VEHICLE">Heavy vehicle</option></SelectInput></label>
          <label className="field"><span>Licence expiry date</span><DateInput value={form.licenseExpiryDate || ''} onChange={value => setForm({ ...form, licenseExpiryDate: value })} /></label>
          <label className="field"><span>Joining date</span><DateInput value={form.joiningDate || ''} onChange={value => setForm({ ...form, joiningDate: value })} /></label>
          <label className="field"><span>Emergency contact name</span><TextInput maxLength={150} value={form.emergencyContactName || ''} onChange={e => setForm({ ...form, emergencyContactName: e.target.value })} /></label>
          <label className="field"><span>Emergency contact phone</span><PhoneInput maxLength={20} value={form.emergencyContactPhone || ''} onChange={e => setForm({ ...form, emergencyContactPhone: e.target.value })} /></label>
          <label className="field field-wide"><span>Address</span><TextArea rows={2} maxLength={1000} value={form.address || ''} onChange={e => setForm({ ...form, address: e.target.value })} /></label>
          <label className="field"><span>City</span><TextInput maxLength={100} value={form.city || ''} onChange={e => setForm({ ...form, city: e.target.value })} /></label>
          <label className="field"><span>State</span><TextInput maxLength={100} value={form.state || ''} onChange={e => setForm({ ...form, state: e.target.value })} /></label>
          <label className="field"><span>Pincode</span><TextInput maxLength={15} value={form.pincode || ''} onChange={e => setForm({ ...form, pincode: e.target.value })} /></label>
        </div>
        <div className="form-actions">
          <button type="button" className="button secondary" onClick={() => { setShowForm(false); setEditingId(null) }}>Cancel</button>
          <button className="button primary" disabled={busy || !schools.length}>{busy ? 'Saving…' : editingId ? 'Update driver' : 'Save driver'}</button>
        </div>
        {!schools.length && <p className="student-subtext">Create an active school record before adding a driver.</p>}
      </form>
    </section>}

    {!showForm && absenceDriver && <section className="panel form-panel">
      <div className="panel-heading">
        <div><span className="section-kicker">DRIVER AVAILABILITY</span><h3>Mark {absenceDriver.firstName} {absenceDriver.lastName || ''} absent</h3><p className="student-subtext">This records date-based unavailability. It does not deactivate the driver's account or change permanent bus assignments.</p></div>
        <button type="button" className="button secondary" onClick={() => setAbsenceDriver(null)}>Close</button>
      </div>
      <form onSubmit={submitAbsence}>
        <div className="form-grid">
          <label className="field"><span>Absence start date *</span><DateInput required value={absenceStartDate} onChange={setAbsenceStartDate} /></label>
          <label className="field"><span>Absence end date *</span><DateInput required value={absenceEndDate} onChange={setAbsenceEndDate} /></label>
          <label className="field"><span>Replacement driver *</span><SelectInput required value={replacementDriverId} onChange={e => setReplacementDriverId(e.target.value ? Number(e.target.value) : '')}><option value="">Select active driver</option>{drivers.filter(driver => driver.schoolId === absenceDriver.schoolId && driver.status === 'ACTIVE' && driver.id !== absenceDriver.id).map(driver => <option key={driver.id} value={driver.id}>{driver.firstName} {driver.lastName} · {driver.driverCode}</option>)}</SelectInput></label>
          <label className="field field-wide"><span>Reason (optional)</span><TextArea rows={2} maxLength={500} value={absenceReason} onChange={e => setAbsenceReason(e.target.value)} placeholder="e.g. Medical leave, personal work" /></label>
        </div>
        <div className="form-actions"><button className="button primary" disabled={absenceBusy || !absenceStartDate || !absenceEndDate || !replacementDriverId || absenceEndDate < absenceStartDate}>{absenceBusy ? 'Saving…' : 'Save absence'}</button></div>
      </form>
      <div className="panel-heading"><div><span className="section-kicker">HISTORY</span><h3>Absence records</h3></div></div>
      {absenceHistory.length ? <div className="table-wrap"><table><thead><tr><th>From</th><th>To</th><th>Replacement driver</th><th>Reason</th><th>Status</th></tr></thead><tbody>{absenceHistory.map(row => <tr key={row.id}><td>{row.startDate}</td><td>{row.endDate}</td><td>{drivers.find(driver => driver.id === row.replacementDriverId)?.firstName || '—'} {drivers.find(driver => driver.id === row.replacementDriverId)?.lastName || ''}</td><td>{row.reason || '—'}</td><td><span className="status-pill active">{row.status}</span></td></tr>)}</tbody></table></div> : <p className="empty-cell">No absence records for this driver.</p>}
    </section>}

    {generatedCredentials.length > 0 && <section className="panel">
      <div className="panel-heading">
        <div><span className="section-kicker">ONE-TIME CREDENTIALS</span><h3>New login accounts</h3><p className="student-subtext">Copy and securely share these temporary credentials now. They are not stored in this screen after you close it.</p></div>
        <div className="page-header-actions">
          <button type="button" className="button secondary" onClick={() => { void navigator.clipboard.writeText(generatedCredentials.map(item => `${item.fullName}: ${item.loginId} / ${item.temporaryPassword}`).join('\n')) }}>Copy all</button>
          <button type="button" className="button secondary" onClick={() => setGeneratedCredentials([])}>Hide credentials</button>
        </div>
      </div>
      <div className="table-wrap"><table><thead><tr><th>Name</th><th>Login ID</th><th>Temporary password</th></tr></thead><tbody>
        {generatedCredentials.map((item, index) => <tr key={item.loginId + index}><td>{item.fullName}</td><td><code>{item.loginId}</code></td><td><code>{item.temporaryPassword}</code></td></tr>)}
      </tbody></table></div>
    </section>}
    {!showForm && <>
      <section className="panel">
        <div className="panel-heading student-list-heading">
          <div><span className="section-kicker">SCHOOL DIRECTORY</span><h3>All drivers <small className="count-label">{filteredDrivers.length}</small></h3></div>
          <div className="table-header-tools">
            <SearchInput className="student-search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search driver, code, phone, licence…" />
            <button type="button" className="button secondary report-button" onClick={() => downloadExcelReport('drivers-report.xls', 'Drivers Report', ['Driver code', 'Driver name', 'Phone', 'Alternate phone', 'Email', 'Driving licence', 'Licence type', 'Licence expiry', 'Joining date', 'School', 'Status'], filteredDrivers.map(driver => [driver.driverCode, `${driver.firstName} ${driver.lastName}`.trim(), driver.phone, driver.alternatePhone || '', driver.email || '', driver.licenseNumber, driver.licenseType || '', driver.licenseExpiryDate || '', driver.joiningDate || '', schools.find(school => school.id === driver.schoolId)?.name || '', driver.status]))}>Export Excel</button>
            <button type="button" className="button secondary report-button" onClick={() => downloadPdfReport('Drivers Report', ['Driver code', 'Driver name', 'Phone', 'Driving licence', 'Licence expiry', 'School', 'Status'], filteredDrivers.map(driver => [driver.driverCode, `${driver.firstName} ${driver.lastName}`.trim(), driver.phone, driver.licenseNumber, driver.licenseExpiryDate || '', schools.find(school => school.id === driver.schoolId)?.name || '', driver.status]))}>Export PDF</button>
          </div>
        </div>
        <div className="table-wrap"><table>
          <thead><tr><th className="select-column"><input className="record-select-checkbox" aria-label="Select all eligible drivers" type="checkbox" checked={selectableDrivers.length > 0 && selectableDrivers.every(driver => selectedDriverIds.includes(driver.id))} onChange={event => setSelectedDriverIds(current => event.target.checked ? Array.from(new Set([...current, ...selectableDrivers.map(driver => driver.id)])) : current.filter(id => !selectableDrivers.some(driver => driver.id === id)))}/></th><th className="row-actions-heading">Actions</th><th>Driver</th><th>Driver code</th><th>Phone</th><th>Driving licence</th><th>Licence expiry</th><th>School</th><th>Status</th></tr></thead>
          <tbody>
            {filteredDrivers.map(driver => <tr key={driver.id}>
              <td className="select-column"><input className="record-select-checkbox" aria-label={`Select ${driver.firstName}`} type="checkbox" disabled={String(driver.status).toUpperCase() !== 'ACTIVE' || !!driver.userId} checked={selectedDriverIds.includes(driver.id)} onChange={event => setSelectedDriverIds(current => event.target.checked ? Array.from(new Set([...current, driver.id])) : current.filter(id => id !== driver.id))}/></td>
              <td className="row-actions-cell"><div className="row-action-menu"><PortalActionMenu label="Row actions" open={openActionMenuId === driver.id} onOpenChange={open => setOpenActionMenuId(open ? driver.id : null)}><button type="button" role="menuitem" onClick={() => { setOpenActionMenuId(null); editDriver(driver) }}>Edit driver</button>{driver.status === 'ACTIVE' && <button type="button" role="menuitem" onClick={() => { setOpenActionMenuId(null); void openAbsenceForm(driver) }}>Mark Absent</button>}{driver.status === 'ACTIVE' && <button type="button" role="menuitem" className="danger" onClick={() => { setOpenActionMenuId(null); void deleteDriver(driver) }}>Delete driver</button>}</PortalActionMenu></div></td>
              <td><strong>{driver.firstName} {driver.lastName}</strong></td>
              <td>{driver.driverCode}</td><td>{driver.phone}</td><td>{driver.licenseNumber}</td>
              <td>{driver.licenseExpiryDate || '—'}</td>
              <td>{schools.find(school => school.id === driver.schoolId)?.name || '—'}</td>
              <td><span className={`status-pill ${driver.status === 'ACTIVE' ? 'active' : 'inactive'}`}>{driver.status}</span></td>
            </tr>)}
            {loading && <tr><td colSpan={9} className="empty-cell">Loading drivers…</td></tr>}
            {!loading && filteredDrivers.length === 0 && <tr><td colSpan={9} className="empty-cell">{search ? 'No drivers match your search.' : 'No drivers found. Add your first driver.'}</td></tr>}
          </tbody>
        </table></div>
      </section>
      <p className="footnote">Deleting a driver deactivates the record and preserves historical transport records. Bus assignment will be managed separately.</p>
    </>}
  </>
}
