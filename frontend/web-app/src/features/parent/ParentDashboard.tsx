import { useCallback, useEffect, useState } from 'react'
import { BusFront, Clock3, MapPin, RefreshCw, Users } from 'lucide-react'
import { api } from '../../pages/LegacyPages'

type ParentChild = {
  studentId: number
  firstName: string
  lastName: string | null
  admissionNumber: string
  className: string
  section: string | null
  transportStatus: string
  activeTripId: number | null
  tripType: string | null
  tripStatus: string | null
  tripDate: string | null
  actualStartAt: string | null
  liveLocation: {
    latitude?: number
    longitude?: number
    speed?: number | null
    accuracy?: number | null
    recordedAt?: string
  } | null
}

export function ParentDashboard({ token, setError }: {
  token: string
  setError: (value: string) => void
}) {
  const [children, setChildren] = useState<ParentChild[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)

  const load = useCallback(async (background = false) => {
    if (background) setRefreshing(true)
    else setLoading(true)
    try {
      setChildren(await api<ParentChild[]>('/api/parent/children', token))
      setLastUpdated(new Date())
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Unable to load your children.')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [token, setError])

  useEffect(() => {
    void load()
    const interval = window.setInterval(() => void load(true), 10000)
    return () => window.clearInterval(interval)
  }, [load])

  const activeTrips = children.filter(child => child.tripStatus === 'IN_PROGRESS').length
  const formatDate = (value: string | null) => value ? new Date(value).toLocaleString() : 'Not available'

  return <>
    <div className="page-intro">
      <div>
        <h2>Parent dashboard</h2>
        <p>View your linked children and their current school bus trip status.</p>
      </div>
      <button className="button secondary" type="button" onClick={() => void load(true)} disabled={refreshing}>
        <RefreshCw size={14}/>{refreshing ? 'Refreshing…' : 'Refresh'}
      </button>
    </div>

    <div className="stats-grid">
      <div className="stat-card"><span>LINKED CHILDREN</span><strong>{children.length}</strong><small>Children connected to your parent email</small></div>
      <div className="stat-card"><span>ACTIVE TRIPS</span><strong>{activeTrips}</strong><small>Trips currently in progress</small></div>
      <div className="stat-card"><span>LAST UPDATED</span><strong>{lastUpdated ? lastUpdated.toLocaleTimeString() : '—'}</strong><small>Automatic refresh every 10 seconds</small></div>
    </div>

    <section className="panel">
      <div className="panel-heading">
        <div><span className="section-kicker">MY FAMILY</span><h3>Children and bus status</h3></div>
        <span className="status-pill active"><Users size={13}/> {children.length} linked</span>
      </div>

      {loading ? <div className="empty-cell">Loading your children's information…</div> :
        children.length === 0 ? <div className="empty-cell">
          No student is linked to this parent account yet. Please ask your school administrator to confirm that your account email matches the parent email saved in the student record.
        </div> :
        <div className="parent-child-grid">
          {children.map(child => {
            const hasLocation = child.liveLocation?.latitude != null && child.liveLocation?.longitude != null
            const mapUrl = hasLocation
              ? `https://www.google.com/maps?q=${child.liveLocation?.latitude},${child.liveLocation?.longitude}`
              : null
            return <article className="panel parent-child-card" key={child.studentId}>
              <div className="panel-heading">
                <div>
                  <span className="section-kicker">STUDENT · {child.admissionNumber}</span>
                  <h3>{child.firstName} {child.lastName || ''}</h3>
                  <p>Class {child.className}{child.section ? ` · Section ${child.section}` : ''}</p>
                </div>
                <span className={`status-pill ${child.tripStatus === 'IN_PROGRESS' ? 'active' : 'pending'}`}>
                  {child.tripStatus ? child.tripStatus.replace('_', ' ') : 'NO ACTIVE TRIP'}
                </span>
              </div>
              <div className="parent-child-details">
                <div><BusFront size={16}/><span>Journey</span><strong>{child.tripType || 'No active journey'}</strong></div>
                <div><Clock3 size={16}/><span>Trip started</span><strong>{formatDate(child.actualStartAt)}</strong></div>
                <div><MapPin size={16}/><span>GPS update</span><strong>{formatDate(child.liveLocation?.recordedAt || null)}</strong></div>
              </div>
              {hasLocation ? <>
                <div className="parent-location-coordinates">
                  <span>Latitude: {child.liveLocation?.latitude?.toFixed(6)}</span>
                  <span>Longitude: {child.liveLocation?.longitude?.toFixed(6)}</span>
                </div>
                <a className="button secondary" href={mapUrl || undefined} target="_blank" rel="noreferrer">
                  <MapPin size={14}/> Open bus location in Maps
                </a>
              </> : <p className="footnote">Live GPS location is not available yet. The driver must start the trip and enable GPS sharing.</p>}
            </article>
          })}
        </div>
      }
    </section>
    <p className="footnote">Location refreshes while this dashboard is open. GPS accuracy and availability depend on the driver's device, permissions and network connection.</p>
  </>
}
