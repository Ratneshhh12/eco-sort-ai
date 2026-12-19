import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPin, Search } from 'lucide-react';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Alert } from '../../components/ui/Alert';
import { Modal } from '../../components/ui/Modal';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { operationsService } from '../../services/operationsService';
import {
  COMPLAINT_CATEGORIES,
  STATUS_LABELS,
  type ComplaintStatus,
} from '../../types/complaint';
import type { MapComplaintPoint, MapComplaintsResponse } from '../../types/operations';

function markerColor(c: MapComplaintPoint): string {
  if (c.priority === 'critical' && c.status !== 'resolved') return '#dc2626'; // Urgent: Red
  if (c.status === 'resolved') return '#16a34a'; // Green
  if (c.status === 'in_progress' || c.status === 'resolution_submitted') return '#f97316'; // Orange
  if (c.status === 'assigned' || c.status === 'accepted') return '#2563eb'; // Blue
  return '#eab308'; // Pending: Yellow
}

export function AdminMapPage() {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  const [data, setData] = useState<MapComplaintsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [category, setCategory] = useState('');
  const [ward, setWard] = useState('');

  // Coordinate editor modal for complaints missing lat/lng
  const [editingPoint, setEditingPoint] = useState<MapComplaintPoint | null>(null);
  const [latInput, setLatInput] = useState('');
  const [lngInput, setLngInput] = useState('');
  const [savingCoords, setSavingCoords] = useState(false);

  const loadMapData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await operationsService.getMapComplaints({
        search: search.trim() || undefined,
        status: status || undefined,
        category: category || undefined,
        ward: ward.trim() || undefined,
      });
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load map data.');
    } finally {
      setLoading(false);
    }
  }, [search, status, category, ward]);

  useEffect(() => {
    void loadMapData();
  }, [loadMapData]);

  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;
    const map = L.map(mapContainerRef.current).setView([20.5937, 78.9629], 5);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);
    layerGroupRef.current = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapInstanceRef.current;
    const group = layerGroupRef.current;
    if (!map || !group || !data) return;

    group.clearLayers();

    // Render valid ward GeoJSON boundaries if present
    for (const wb of data.ward_boundaries) {
      try {
        const parsed = JSON.parse(wb.boundary_geojson);
        L.geoJSON(parsed, {
          style: { color: '#059669', weight: 2, fillOpacity: 0.08 },
        })
          .bindPopup(`<strong>${wb.ward_number}</strong>: ${wb.name}`)
          .addTo(group);
      } catch {
        // Skip invalid GeoJSON safely
      }
    }

    const bounds: L.LatLngTuple[] = [];
    for (const c of data.mappable) {
      if (c.latitude === null || c.longitude === null) continue;
      const pos: L.LatLngTuple = [c.latitude, c.longitude];
      bounds.push(pos);
      const color = markerColor(c);
      L.circleMarker(pos, {
        radius: 9,
        color: '#ffffff',
        weight: 2,
        fillColor: color,
        fillOpacity: 0.92,
      })
        .bindPopup(
          `<div style="min-width:190px;font-family:Inter,sans-serif;">
            <div style="font-weight:700;color:#047857;font-size:12px;">${c.complaint_number}</div>
            <div style="font-weight:600;margin:2px 0;font-size:13px;">${c.title}</div>
            <div style="font-size:11px;color:#475569;">${c.category} • ${c.ward}</div>
            <div style="font-size:11px;margin-top:4px;">Status: <strong>${c.status}</strong> | Priority: <strong>${c.priority}</strong></div>
            <a href="/admin/complaints/${c.id}" style="display:inline-block;margin-top:6px;font-size:12px;font-weight:600;color:#059669;">Open Details →</a>
          </div>`
        )
        .addTo(group);
    }

    if (bounds.length > 0) {
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 14 });
    }
  }, [data]);

  const handleSaveCoords = async () => {
    if (!editingPoint) return;
    const lat = Number(latInput);
    const lng = Number(lngInput);
    if (Number.isNaN(lat) || Number.isNaN(lng)) {
      setError('Enter valid numeric latitude and longitude values.');
      return;
    }
    setSavingCoords(true);
    try {
      await operationsService.updateComplaintCoordinates(editingPoint.id, lat, lng);
      setEditingPoint(null);
      await loadMapData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update coordinates.');
    } finally {
      setSavingCoords(false);
    }
  };

  return (
    <DashboardLayout
      title="Municipal Waste Map"
      subtitle="Live complaint locations plotted from saved coordinates using OpenStreetMap"
    >
      <div className="space-y-5">
        {error && <Alert variant="error">{error}</Alert>}

        {/* Filters */}
        <Card className="p-4 grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ID or Title..."
              className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-sm"
            />
          </div>
          <select
            aria-label="Map filter status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
          >
            <option value="">All Statuses</option>
            {(Object.keys(STATUS_LABELS) as ComplaintStatus[]).map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s]}
              </option>
            ))}
          </select>
          <select
            aria-label="Map filter category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
          >
            <option value="">All Categories</option>
            {COMPLAINT_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={ward}
            onChange={(e) => setWard(e.target.value)}
            placeholder="Filter by Ward..."
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
        </Card>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-slate-600">
          {[
            { label: 'Pending', color: 'bg-yellow-500' },
            { label: 'Assigned', color: 'bg-blue-600' },
            { label: 'In Progress', color: 'bg-orange-500' },
            { label: 'Resolved', color: 'bg-green-600' },
            { label: 'Urgent', color: 'bg-red-600' },
          ].map((l) => (
            <span key={l.label} className="inline-flex items-center gap-1.5">
              <span className={`h-3 w-3 rounded-full ${l.color}`} />
              {l.label}
            </span>
          ))}
        </div>

        {/* Leaflet Map Container */}
        <Card className="overflow-hidden relative">
          {loading && (
            <div className="absolute inset-0 z-10 bg-white/70 flex items-center justify-center text-sm font-medium text-slate-600">
              Loading municipal map...
            </div>
          )}
          <div ref={mapContainerRef} className="w-full h-[460px] z-0" />
        </Card>

        {/* Complaints Missing Coordinates */}
        <Card className="p-6 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Complaints Without Saved Coordinates ({data?.missing_coordinates.length ?? 0})
              </h3>
              <p className="text-xs text-slate-500">
                EcoSort AI never fabricates coordinates. Add verified latitude/longitude to
                plot these complaints on the map.
              </p>
            </div>
          </div>

          {(data?.missing_coordinates ?? []).length === 0 ? (
            <p className="text-xs text-slate-500 py-4">
              All matching complaints have saved coordinates or none are pending location.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {data!.missing_coordinates.map((c) => (
                <div
                  key={c.id}
                  className="py-3 flex flex-wrap items-center justify-between gap-3 text-sm"
                >
                  <div>
                    <Link
                      to={`/admin/complaints/${c.id}`}
                      className="font-mono text-xs font-bold text-emerald-700 hover:underline"
                    >
                      {c.complaint_number}
                    </Link>
                    <p className="font-semibold text-slate-900">{c.title}</p>
                    <p className="text-xs text-slate-500">
                      {c.address}, {c.ward}, {c.city}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={c.status} />
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setEditingPoint(c);
                        setLatInput('');
                        setLngInput('');
                      }}
                    >
                      <MapPin className="h-3.5 w-3.5" />
                      Add Coordinates
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Modal
        open={editingPoint !== null}
        onClose={() => setEditingPoint(null)}
        title={`Set Coordinates — ${editingPoint?.complaint_number || ''}`}
      >
        <div className="space-y-3.5">
          <p className="text-xs text-slate-600">
            Address: {editingPoint?.address}, {editingPoint?.ward}, {editingPoint?.city}
          </p>
          <input
            type="text"
            placeholder="Latitude (e.g., 12.971599)"
            value={latInput}
            onChange={(e) => setLatInput(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
          />
          <input
            type="text"
            placeholder="Longitude (e.g., 77.594566)"
            value={lngInput}
            onChange={(e) => setLngInput(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
          />
          <Button className="w-full" isLoading={savingCoords} onClick={handleSaveCoords}>
            Save Location Coordinates
          </Button>
        </div>
      </Modal>
    </DashboardLayout>
  );
}
