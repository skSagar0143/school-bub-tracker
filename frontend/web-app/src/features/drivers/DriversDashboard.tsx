import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '../../pages/LegacyPages'
import type { SchoolDriver } from '../../pages/LegacyPages'
import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  Crosshair,
  Gauge,
  MapPin,
  Navigation,
  Play,
  Radio,
  RefreshCw,
  Square,
} from 'lucide-react'

type DriverTripStop = { id: number; stopName: string; stopOrder: number; estimatedArrivalTime: string | null; status: string }
type DriverTripStudent = { id: number; studentName: string; admissionNumber: string; className: string | null; section: string | null; stopId: number; stopName: string; status: string }
type DriverTrip = { id: number; busId: number; routeId: number; tripType: string; tripDate: string; scheduledStartTime: string; status: string; stops: DriverTripStop[]; students: DriverTripStudent[] }

type GPSPosition = {
  latitude: number
  longitude: number
  accuracy: number
  speed: number | null
  heading: number | null
}

export function DriversDashboard({
  token,
  setError,
}: {
  token: string
  setError: (value: string) => void
}) {
  const [driver, setDriver] = useState<SchoolDriver | null>(null)
  const [loading, setLoading] = useState(true)
  const [tripId, setTripId] = useState('')
  const [trips, setTrips] = useState<DriverTrip[]>([])
  const [tripBusy, setTripBusy] = useState(false)
  const [operationNotice, setOperationNotice] = useState('')
  const selectedTrip = trips.find(trip => String(trip.id) === tripId) || null

  const loadTrips = useCallback(async () => {
    try {
      const result = await api<DriverTrip[]>('/api/driver/trips/today', token)
      setTrips(result)
      setTripId(current => result.some(trip => String(trip.id) === current) ? current : (result[0] ? String(result[0].id) : ''))
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Unable to load today\'s assigned trips.')
    }
  }, [token, setError])
  const [sharing, setSharing] = useState(false)
  const [position, setPosition] = useState<GPSPosition | null>(null)
  const [gpsError, setGpsError] = useState('')
  const [lastSentAt, setLastSentAt] = useState<string | null>(null)
  const [sending, setSending] = useState(false)

  const watchIdRef = useRef<number | null>(null)
  const intervalIdRef = useRef<number | null>(null)
  const latestPositionRef = useRef<GeolocationPosition | null>(null)
  const sharingRef = useRef(false)
  const sendingRef = useRef(false)

  useEffect(() => {
    let cancelled = false

    Promise.all([api<SchoolDriver>('/driver/me', token), api<DriverTrip[]>('/api/driver/trips/today', token)])
      .then(([profile, assignedTrips]) => {
        if (!cancelled) {
          setDriver(profile)
          setTrips(assignedTrips)
          setTripId(assignedTrips[0] ? String(assignedTrips[0].id) : '')
        }
      })
      .catch(error => {
        if (!cancelled) setError(error instanceof Error ? error.message : 'Unable to load your driver workspace.')
      })
      .finally(() => { if (!cancelled) setLoading(false) })

    return () => {
      cancelled = true
    }
  }, [token, setError])

  const stopSharing = useCallback(() => {
    sharingRef.current = false

    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current)
      watchIdRef.current = null
    }

    if (intervalIdRef.current !== null) {
      window.clearInterval(intervalIdRef.current)
      intervalIdRef.current = null
    }

    latestPositionRef.current = null
    sendingRef.current = false
    setSharing(false)
    setSending(false)
  }, [])

  const sendPosition = useCallback(async (gpsPosition: GeolocationPosition, selectedTripId: number) => {
    if (!sharingRef.current || sendingRef.current) return

    sendingRef.current = true
    setSending(true)

    try {
      await api<void>('/api/driver/location', token, {
        method: 'POST',
        body: JSON.stringify({
          tripId: selectedTripId,
          latitude: gpsPosition.coords.latitude,
          longitude: gpsPosition.coords.longitude,
          accuracy: gpsPosition.coords.accuracy,
          speed: gpsPosition.coords.speed,
          heading: gpsPosition.coords.heading,
        }),
      })

      if (sharingRef.current) {
        setLastSentAt(new Date().toLocaleTimeString())
        setGpsError('')
      }
    } catch (error) {
      if (sharingRef.current) {
        setGpsError(error instanceof Error ? error.message : 'Unable to send your GPS location.')
      }
    } finally {
      sendingRef.current = false
      setSending(false)
    }
  }, [token])

  const startSharing = useCallback(() => {
    setGpsError('')

    const selectedTripId = Number(tripId)
    if (!Number.isSafeInteger(selectedTripId) || selectedTripId <= 0) {
      setGpsError('Select one of your assigned trips that is currently in progress before starting GPS sharing.')
      return
    }

    if (!navigator.geolocation) {
      setGpsError('This browser does not support GPS location.')
      return
    }

    if (!window.isSecureContext) {
      setGpsError('GPS requires HTTPS or localhost. Open the application using a secure connection.')
      return
    }

    sharingRef.current = true
    setSharing(true)
    setLastSentAt(null)

    watchIdRef.current = navigator.geolocation.watchPosition(
      gpsPosition => {
        if (!sharingRef.current) return

        latestPositionRef.current = gpsPosition
        setPosition({
          latitude: gpsPosition.coords.latitude,
          longitude: gpsPosition.coords.longitude,
          accuracy: gpsPosition.coords.accuracy,
          speed: gpsPosition.coords.speed,
          heading: gpsPosition.coords.heading,
        })

        // Send the first fix immediately; subsequent fixes are throttled to 5 seconds.
        if (intervalIdRef.current === null) {
          void sendPosition(gpsPosition, selectedTripId)
          intervalIdRef.current = window.setInterval(() => {
            const latest = latestPositionRef.current
            if (latest) void sendPosition(latest, selectedTripId)
          }, 5000)
        }
      },
      gpsFailure => {
        const messages: Record<number, string> = {
          1: 'Location permission was denied. Allow location access in your browser settings.',
          2: 'Your current location is unavailable. Check your device GPS and try again.',
          3: 'The GPS request timed out. Please try again.',
        }
        setGpsError(messages[gpsFailure.code] || 'Unable to read your current location.')
        stopSharing()
      },
      {
        enableHighAccuracy: true,
        maximumAge: 3000,
        timeout: 20000,
      },
    )
  }, [tripId, sendPosition, stopSharing])

  useEffect(() => {
    return () => stopSharing()
  }, [stopSharing])

  async function operateTrip(path: string, body: unknown, successMessage: string) {
    if (!selectedTrip) return
    setTripBusy(true)
    try {
      await api<DriverTrip>(path, token, { method: 'PATCH', body: JSON.stringify(body) })
      await loadTrips()
      setGpsError('')
      setOperationNotice(successMessage)
    } catch (error) {
      setOperationNotice('')
      setGpsError(error instanceof Error ? error.message : 'Unable to update trip.')
    } finally { setTripBusy(false) }
  }

  useEffect(() => {
    if (selectedTrip?.status !== 'IN_PROGRESS') return
    const interval = window.setInterval(() => void loadTrips(), 10000)
    return () => window.clearInterval(interval)
  }, [selectedTrip?.id, selectedTrip?.status, loadTrips])

  const formatCoordinate = (value: number | undefined) =>
    value === undefined ? '—' : value.toFixed(6)

  return <>
    <div className="page-intro">
      <div>
        <h2>My Driver Dashboard</h2>
        <p>Manage your driver profile and share your live bus location.</p>
      </div>
      <span className={`status-pill ${driver?.status === 'ACTIVE' ? 'active' : 'inactive'}`}>
        {loading ? 'LOADING' : driver?.status || 'UNAVAILABLE'}
      </span>
    </div>

    <div className="stats-grid">
      <div className="stat-card">
        <span>DRIVER CODE</span>
        <strong>{driver?.driverCode || '—'}</strong>
        <small>Your registered driver ID</small>
      </div>
      <div className="stat-card">
        <span>ACCOUNT STATUS</span>
        <strong>{driver?.status || (loading ? 'Loading' : '—')}</strong>
        <small>Your current driver profile status</small>
      </div>
      <div className="stat-card">
        <span>SCHOOL ID</span>
        <strong>{driver?.schoolId ?? '—'}</strong>
        <small>Your assigned school</small>
      </div>
    </div>

    <section className="panel driver-live-panel">
      <div className="panel-heading">
        <div>
          <span className="section-kicker">LIVE BUS TRACKING</span>
          <h3>Share GPS location</h3>
        </div>
        <span className={`status-pill ${sharing ? 'active' : 'inactive'}`}>
          {sharing ? 'SHARING' : 'STOPPED'}
        </span>
      </div>

      <div className="driver-live-body">
        <div className="driver-live-intro">
          <Radio size={21} />
          <div>
            <strong>Driver location sharing</strong>
            <p>Keep this page open during the trip. Your latest GPS coordinates will be sent to the server every 5 seconds.</p>
          </div>
        </div>

        <label className="driver-trip-field">
          <span>Today's assigned trip</span>
          <select value={tripId} onChange={event => setTripId(event.target.value)} disabled={sharing || trips.length === 0}>
            {trips.map(trip => <option key={trip.id} value={trip.id}>#{trip.id} · {trip.tripType} · {trip.scheduledStartTime.slice(0, 5)} · {trip.status}</option>)}
          </select>
          {trips.length === 0 && <small>No trips are assigned to you for today.</small>}
        </label>

        <div className="driver-live-actions">
          {!sharing ? (
            <button
              type="button"
              className="button primary"
              onClick={startSharing}
              disabled={loading || driver?.status !== 'ACTIVE' || !selectedTrip || selectedTrip.status !== 'IN_PROGRESS'}
            >
              <Play size={15} /> Start GPS sharing
            </button>
          ) : (
            <button type="button" className="button danger" onClick={stopSharing}>
              <Square size={15} /> Stop GPS sharing
            </button>
          )}
          <span>{sharing ? 'GPS watcher is active' : 'Location sharing is stopped'}</span>
        </div>

        {gpsError && (
          <div className="driver-live-alert error">
            <AlertCircle size={17} />
            <span>{gpsError}</span>
          </div>
        )}

        {sharing && !gpsError && (
          <div className="driver-live-alert success">
            <CheckCircle2 size={17} />
            <span>{sending ? 'Sending location to server…' : 'GPS tracking is active.'}</span>
          </div>
        )}

        <div className="driver-live-metrics">
          <div><MapPin /><span>Latitude</span><strong>{formatCoordinate(position?.latitude)}</strong></div>
          <div><Navigation /><span>Longitude</span><strong>{formatCoordinate(position?.longitude)}</strong></div>
          <div><Crosshair /><span>GPS accuracy</span><strong>{position ? `${position.accuracy.toFixed(1)} m` : '—'}</strong></div>
          <div><Gauge /><span>Speed</span><strong>{position?.speed == null ? '—' : `${(position.speed * 3.6).toFixed(1)} km/h`}</strong></div>
          <div><Navigation /><span>Heading</span><strong>{position?.heading == null ? '—' : `${position.heading.toFixed(0)}°`}</strong></div>
          <div><Clock3 /><span>Last API update</span><strong>{lastSentAt || 'Not sent yet'}</strong></div>
        </div>

        <p className="driver-live-note">
          <AlertCircle size={15} />
          Browser GPS may pause when the phone is locked or the browser is in the background. This version is intended for foreground testing.
        </p>
      </div>
    </section>

    <section className="panel driver-trip-operations">
      <div className="panel-heading"><div><span className="section-kicker">TODAY'S ASSIGNMENT</span><h3>Trip operations</h3></div><button className="button secondary" type="button" onClick={() => void loadTrips()} disabled={tripBusy}><RefreshCw size={14}/> Refresh</button></div>
      {!selectedTrip ? <div className="empty-cell">No trip is assigned to your driver account for today.</div> : <>
        {operationNotice && <div className="driver-live-alert success"><CheckCircle2 size={16}/><span>{operationNotice}</span></div>}
        <div className="driver-trip-summary"><strong>Trip #{selectedTrip.id} · {selectedTrip.tripType}</strong><span>{selectedTrip.status} · {selectedTrip.scheduledStartTime.slice(0, 5)}</span>
          {selectedTrip.status === 'SCHEDULED' && <button className="button primary" disabled={tripBusy} onClick={() => void operateTrip(`/api/driver/trips/${selectedTrip.id}/status`, { status: 'IN_PROGRESS' }, 'Trip started')}>Start trip</button>}
          {selectedTrip.status === 'IN_PROGRESS' && <button className="button secondary" disabled={tripBusy} onClick={() => void operateTrip(`/api/driver/trips/${selectedTrip.id}/status`, { status: 'COMPLETED' }, 'Trip completed')}>Complete trip</button>}
        </div>
        <h4>Route stops</h4><div className="table-wrap"><table><thead><tr><th>Stop</th><th>ETA</th><th>Status</th><th>Action</th></tr></thead><tbody>
          {selectedTrip.stops.map(stop => <tr key={stop.id}><td>{stop.stopOrder}. {stop.stopName}</td><td>{stop.estimatedArrivalTime?.slice(0,5) || '—'}</td><td>{stop.status}</td><td>{stop.status === 'PENDING' && <><button className="button secondary small" disabled={tripBusy} onClick={() => void operateTrip(`/api/driver/trips/${selectedTrip.id}/stops/${stop.id}/status`, {status:'ARRIVED'}, 'Stop arrived')}>Arrived</button> <button className="button secondary small" disabled={tripBusy} onClick={() => void operateTrip(`/api/driver/trips/${selectedTrip.id}/stops/${stop.id}/status`, {status:'SKIPPED'}, 'Stop skipped')}>Skip</button></>}{stop.status === 'ARRIVED' && <button className="button secondary small" disabled={tripBusy || selectedTrip.students.some(student => student.stopId === stop.id && student.status === 'WAITING')} onClick={() => void operateTrip(`/api/driver/trips/${selectedTrip.id}/stops/${stop.id}/status`, {status:'DEPARTED'}, 'Stop departed')}>Departed</button>}</td></tr>)}
        </tbody></table></div>
        <h4>Students at stops</h4><div className="table-wrap"><table><thead><tr><th>Student</th><th>Stop</th><th>Status</th><th>Action</th></tr></thead><tbody>
          {selectedTrip.students.map(student => <tr key={student.id}><td>{student.studentName}<small className="table-subtext">{student.admissionNumber} · {student.className || ''} {student.section || ''}</small></td><td>{student.stopName}</td><td>{student.status}</td><td>{student.status === 'WAITING' && <><button className="button secondary small" disabled={tripBusy || !selectedTrip.stops.some(stop => stop.id === student.stopId && stop.status === 'ARRIVED')} onClick={() => void operateTrip(`/api/driver/trips/${selectedTrip.id}/students/${student.id}/status`, {status:selectedTrip.tripType === 'PICKUP' ? 'BOARDED' : 'DROPPED'}, 'Student status updated')}>{selectedTrip.tripType === 'PICKUP' ? 'Boarded' : 'Dropped'}</button> <button className="button secondary small" disabled={tripBusy || !selectedTrip.stops.some(stop => stop.id === student.stopId && stop.status === 'ARRIVED')} onClick={() => void operateTrip(`/api/driver/trips/${selectedTrip.id}/students/${student.id}/status`, {status:'ABSENT'}, 'Student marked absent')}>Absent</button></>}</td></tr>)}
        </tbody></table></div>
      </>}
    </section>

    <section className="panel">
      <div className="panel-heading">
        <div>
          <span className="section-kicker">MY PROFILE</span>
          <h3>{driver ? `${driver.firstName} ${driver.lastName}` : 'Driver profile'}</h3>
        </div>
      </div>
      {loading ? <div className="empty-cell">Loading your profile…</div> : driver ? (
        <div className="details-grid">
          <div className="detail"><span>Driver code</span><strong>{driver.driverCode}</strong></div>
          <div className="detail"><span>Phone</span><strong>{driver.phone || 'Not provided'}</strong></div>
          <div className="detail"><span>Email</span><strong>{driver.email || 'Not provided'}</strong></div>
          <div className="detail"><span>License number</span><strong>{driver.licenseNumber || 'Not provided'}</strong></div>
          <div className="detail"><span>License type</span><strong>{driver.licenseType || 'Not provided'}</strong></div>
          <div className="detail"><span>License expiry</span><strong>{driver.licenseExpiryDate || 'Not provided'}</strong></div>
        </div>
      ) : (
        <div className="empty-cell">Your driver profile could not be loaded. Please contact your school administrator.</div>
      )}
    </section>
  </>
}
