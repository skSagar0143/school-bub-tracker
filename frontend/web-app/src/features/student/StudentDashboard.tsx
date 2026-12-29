import { useCallback, useEffect, useState } from 'react'
import { BusFront, Clock3, MapPin, RefreshCw, Route } from 'lucide-react'
import { api } from '../../pages/LegacyPages'

type StudentTrip = {
  tripId: number
  tripDate: string
  tripType: string
  scheduledStartTime: string
  tripStatus: string
  studentStatus: string
  stopName: string
  boardedAt: string | null
  droppedAt: string | null
  liveLocation: { latitude?: number; longitude?: number; speed?: number | null; recordedAt?: string; receivedAt?: string } | null
  routeStops: { id: number; stopName: string; stopOrder: number; status: string; estimatedArrivalTime: string | null }[]
}
type StudentPortal = {
  studentId: number
  firstName: string
  lastName: string | null
  admissionNumber: string
  className: string
  section: string | null
  schoolId: number
  trips: StudentTrip[]
}

export function StudentDashboard({ token, setError }: {
  token: string
  setError: (value: string) => void
}) {
  const [portal, setPortal] = useState<StudentPortal | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)

  const load = useCallback(async (background = false) => {
    if (background) setRefreshing(true)
    else setLoading(true)
    try {
      setPortal(await api<StudentPortal>('/api/student/me', token))
      setLastUpdated(new Date())
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Unable to load your student portal.')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [token, setError])

  useEffect(() => {
    void load()
    const interval = window.setInterval(() => void load(true), 15000)
    return () => window.clearInterval(interval)
  }, [load])

  const activeTrip = portal?.trips.find(trip => trip.tripStatus === 'IN_PROGRESS') || null
  const formatDate = (value: string | null) => value ? new Date(value).toLocaleString() : '—'

  return <>
    <div className="page-intro">
      <div><h2>Student dashboard</h2><p>View your transport information and personal trip history.</p></div>
      <button className="button secondary" type="button" onClick={() => void load(true)} disabled={refreshing}><RefreshCw size={14}/>{refreshing ? 'Refreshing…' : 'Refresh'}</button>
    </div>

    {loading ? <section className="panel"><div className="empty-cell">Loading your student profile…</div></section> : !portal ? <section className="panel"><div className="empty-cell">No active student profile is linked to this login. Please contact your school administrator.</div></section> : <>
      <div className="stats-grid">
        <div className="stat-card"><span>STUDENT</span><strong>{portal.firstName} {portal.lastName || ''}</strong><small>Admission {portal.admissionNumber}</small></div>
        <div className="stat-card"><span>CLASS</span><strong>{portal.className}{portal.section ? ` · ${portal.section}` : ''}</strong><small>Your current class and section</small></div>
        <div className="stat-card"><span>TRIP STATUS</span><strong>{activeTrip?.tripStatus || 'NO ACTIVE TRIP'}</strong><small>{lastUpdated ? `Updated ${lastUpdated.toLocaleTimeString()}` : 'Waiting for updates'}</small></div>
      </div>

      {activeTrip && <section className="panel student-live-panel">
        <div className="panel-heading"><div><span className="section-kicker">LIVE BUS JOURNEY</span><h3>{activeTrip.tripType === 'PICKUP' ? 'Morning pickup' : 'Afternoon drop'}</h3></div><span className="status-pill active">IN PROGRESS</span></div>
        <div className="student-live-summary">
          <div><Route size={17}/><span>Your stop</span><strong>{activeTrip.stopName}</strong></div>
          <div><BusFront size={17}/><span>Your status</span><strong>{activeTrip.studentStatus}</strong></div>
          <div><Clock3 size={17}/><span>Last GPS update</span><strong>{formatDate(activeTrip.liveLocation?.receivedAt || activeTrip.liveLocation?.recordedAt || null)}</strong></div>
        </div>
        <div className="student-route-stops">{activeTrip.routeStops.map(stop => <div className={`student-route-stop ${stop.status.toLowerCase()}`} key={stop.id}><span>{stop.stopOrder}</span><div><strong>{stop.stopName}</strong><small>{stop.status}{stop.estimatedArrivalTime ? ` · ETA ${stop.estimatedArrivalTime.slice(0,5)}` : ''}</small></div></div>)}</div>
        {activeTrip.liveLocation?.latitude != null && activeTrip.liveLocation.longitude != null ? <a className="button secondary" href={`https://www.google.com/maps?q=${activeTrip.liveLocation.latitude},${activeTrip.liveLocation.longitude}`} target="_blank" rel="noreferrer"><MapPin size={14}/> View current bus location</a> : <p className="footnote">The driver has not shared a GPS location yet.</p>}
      </section>}

      <section className="panel">
        <div className="panel-heading"><div><span className="section-kicker">TRANSPORT RECORD</span><h3>My recent trips</h3></div><span className="count-label">{portal.trips.length}</span></div>
        {portal.trips.length === 0 ? <div className="empty-cell">No trips are available yet. Your school will add you to a transport assignment.</div> : <div className="table-wrap"><table><thead><tr><th>Date</th><th>Journey</th><th>Scheduled</th><th>Your stop</th><th>Your status</th><th>Trip status</th></tr></thead><tbody>
          {portal.trips.map(trip => <tr key={trip.tripId}><td>{trip.tripDate}</td><td>{trip.tripType}</td><td>{trip.scheduledStartTime.slice(0,5)}</td><td>{trip.stopName}</td><td>{trip.studentStatus}</td><td><span className={`status-pill ${trip.tripStatus === 'COMPLETED' ? 'active' : trip.tripStatus === 'CANCELLED' ? 'inactive' : 'pending'}`}>{trip.tripStatus}</span></td></tr>)}
        </tbody></table></div>}
      </section>
    </>}
    <p className="footnote">Trip and location information refreshes automatically while this dashboard is open. Contact your school if your transport assignment is incorrect.</p>
  </>
}
