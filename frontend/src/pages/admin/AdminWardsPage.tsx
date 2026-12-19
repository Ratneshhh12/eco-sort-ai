import { useCallback, useEffect, useState } from 'react';
import { Building2, Plus, Power } from 'lucide-react';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Alert } from '../../components/ui/Alert';
import { Modal } from '../../components/ui/Modal';
import { ApiError } from '../../services/api';
import { operationsService } from '../../services/operationsService';
import type { Ward } from '../../types/operations';

export function AdminWardsPage() {
  const [wards, setWards] = useState<Ward[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingWard, setEditingWard] = useState<Ward | null>(null);
  const [wardNumber, setWardNumber] = useState('');
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [description, setDescription] = useState('');
  const [boundaryGeojson, setBoundaryGeojson] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await operationsService.listWards();
      setWards(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load wards.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setEditingWard(null);
    setWardNumber('');
    setName('');
    setCity('');
    setDescription('');
    setBoundaryGeojson('');
    setModalOpen(true);
  };

  const openEdit = (w: Ward) => {
    setEditingWard(w);
    setWardNumber(w.ward_number);
    setName(w.name);
    setCity(w.city);
    setDescription(w.description || '');
    setBoundaryGeojson(w.boundary_geojson || '');
    setModalOpen(true);
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      if (editingWard) {
        await operationsService.updateWard(editingWard.id, {
          ward_number: wardNumber,
          name,
          city,
          description: description || undefined,
          boundary_geojson: boundaryGeojson,
        });
        setSuccess('Ward updated.');
      } else {
        await operationsService.createWard({
          ward_number: wardNumber,
          name,
          city,
          description: description || undefined,
          boundary_geojson: boundaryGeojson || undefined,
        });
        setSuccess('Ward created.');
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save ward.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (w: Ward) => {
    setError(null);
    try {
      const updated = await operationsService.updateWard(w.id, { is_active: !w.is_active });
      setWards((prev) => prev.map((item) => (item.id === w.id ? updated : item)));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to toggle ward.');
    }
  };

  return (
    <DashboardLayout
      title="Ward Management"
      subtitle="Configure municipal wards, compare ward performance, and manage GeoJSON boundaries"
    >
      <div className="space-y-6">
        {error && <Alert variant="error">{error}</Alert>}
        {success && <Alert variant="success">{success}</Alert>}

        <div className="flex items-center justify-between">
          <p className="text-sm text-slate-600">{wards.length} municipal wards</p>
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Create Ward
          </Button>
        </div>

        {loading ? (
          <div className="h-32 bg-slate-100 rounded-2xl animate-pulse" />
        ) : wards.length === 0 ? (
          <Card className="p-10 text-center text-sm text-slate-500">
            No wards configured yet. Create your first municipal ward to organize staff and
            complaints.
          </Card>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {wards.map((w) => (
              <Card key={w.id} className="p-5 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-xs font-bold uppercase text-emerald-700">
                      {w.ward_number}
                    </span>
                    <h3 className="text-lg font-bold text-slate-900">{w.name}</h3>
                    <p className="text-xs text-slate-500">{w.city}</p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                      w.is_active
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-slate-100 text-slate-500 border border-slate-200'
                    }`}
                  >
                    {w.is_active ? 'Active' : 'Inactive'}
                  </span>
                </div>

                {w.description && (
                  <p className="text-xs text-slate-600 line-clamp-2">{w.description}</p>
                )}

                <div className="grid grid-cols-3 gap-2 text-center bg-slate-50 rounded-xl p-3 text-xs">
                  <div>
                    <span className="text-slate-500 block">Total</span>
                    <span className="font-bold text-slate-900">{w.total_complaints}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Pending</span>
                    <span className="font-bold text-amber-700">{w.pending_complaints}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Rate</span>
                    <span className="font-bold text-emerald-700">{w.resolution_rate}%</span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                  <span className="text-slate-500 flex items-center gap-1">
                    <Building2 className="h-3.5 w-3.5" />
                    {w.assigned_staff_count} staff
                  </span>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => openEdit(w)}>
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => void handleToggleActive(w)}
                    >
                      <Power className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingWard ? 'Edit Ward' : 'Create Municipal Ward'}
      >
        <div className="space-y-3.5">
          <input
            type="text"
            placeholder="Ward Number (e.g., Ward 14)"
            value={wardNumber}
            onChange={(e) => setWardNumber(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
          />
          <input
            type="text"
            placeholder="Ward Name (e.g., Green Park Zone)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
          />
          <input
            type="text"
            placeholder="City"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
          />
          <textarea
            rows={2}
            placeholder="Description (optional)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
          />
          <textarea
            rows={3}
            placeholder="Optional GeoJSON Polygon / Feature JSON"
            value={boundaryGeojson}
            onChange={(e) => setBoundaryGeojson(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-mono"
          />
          <Button className="w-full" isLoading={saving} onClick={handleSave}>
            {editingWard ? 'Save Changes' : 'Create Ward'}
          </Button>
        </div>
      </Modal>
    </DashboardLayout>
  );
}
