import { useState } from 'react';
import { Download, FileSpreadsheet, Printer } from 'lucide-react';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Alert } from '../../components/ui/Alert';
import { Logo } from '../../components/ui/Logo';
import { operationsService } from '../../services/operationsService';
import { COMPLAINT_CATEGORIES, STATUS_LABELS, type ComplaintStatus } from '../../types/complaint';

const REPORT_TYPES = [
  { value: 'monthly', label: 'Monthly Municipal Report' },
  { value: 'ward', label: 'Ward-Wise Report' },
  { value: 'status', label: 'Complaint Status Report' },
  { value: 'staff', label: 'Staff Performance Report' },
  { value: 'category', label: 'Waste Category Report' },
  { value: 'overdue', label: 'Overdue Complaints Report' },
  { value: 'ai_classification', label: 'AI Classification Report' },
];

interface ReportResult {
  report_type: string;
  generated_at: string;
  filters: Record<string, string | null>;
  summary: { total_records: number; matching_complaints: number };
  columns: string[];
  rows: string[][];
}

export function AdminReportsPage() {
  const [reportType, setReportType] = useState('monthly');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [ward, setWard] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');

  const [report, setReport] = useState<ReportResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const params = {
    report_type: reportType,
    date_from: dateFrom,
    date_to: dateTo,
    ward,
    category,
    status,
  };

  const handleGenerate = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = (await operationsService.getReport(params)) as ReportResult;
      setReport(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate report.');
    } finally {
      setLoading(false);
    }
  };

  const handleCsv = async () => {
    setError(null);
    try {
      await operationsService.downloadReportCsv(params);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to download CSV.');
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <DashboardLayout
      title="Reports & Export"
      subtitle="Generate, preview, print, and export filtered municipal waste reports"
    >
      <div className="space-y-6">
        {error && <Alert variant="error">{error}</Alert>}

        {/* Controls (hidden when printing) */}
        <Card className="p-5 space-y-4 print:hidden">
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Report Type
              </label>
              <select
                value={reportType}
                onChange={(e) => setReportType(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                {REPORT_TYPES.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                From Date
              </label>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                To Date
              </label>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Ward
              </label>
              <input
                type="text"
                placeholder="All Wards"
                value={ward}
                onChange={(e) => setWard(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="">All Categories</option>
                {COMPLAINT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="">All Statuses</option>
                {(Object.keys(STATUS_LABELS) as ComplaintStatus[]).map((s) => (
                  <option key={s} value={s}>
                    {STATUS_LABELS[s]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5 pt-2">
            <Button isLoading={loading} onClick={handleGenerate}>
              <FileSpreadsheet className="h-4 w-4" />
              Generate Preview
            </Button>
            <Button variant="outline" onClick={handleCsv}>
              <Download className="h-4 w-4" />
              Download CSV
            </Button>
            <Button variant="secondary" disabled={!report} onClick={handlePrint}>
              <Printer className="h-4 w-4" />
              Print / Save PDF
            </Button>
          </div>
        </Card>

        {/* Report Preview */}
        {report && (
          <Card className="p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200">
              <div className="space-y-1">
                <Logo size="sm" />
                <h2 className="text-lg font-bold text-slate-900 pt-1">
                  {REPORT_TYPES.find((r) => r.value === report.report_type)?.label}
                </h2>
                <p className="text-xs text-slate-500">
                  Generated: {new Date(report.generated_at).toLocaleString()} • Matching
                  Records: {report.summary.total_records}
                </p>
              </div>
            </div>

            {report.rows.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">
                No records match the selected report filters.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                      {report.columns.map((col) => (
                        <th key={col} className="py-2.5 pr-4">
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {report.rows.map((row, idx) => (
                      <tr key={idx}>
                        {row.map((cell, cIdx) => (
                          <td key={cIdx} className="py-2.5 pr-4 text-slate-800">
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        )}
      </div>
    </DashboardLayout>
  );
}
