import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Cpu,
  Recycle,
  ScanLine,
  UploadCloud,
} from 'lucide-react';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Alert } from '../../components/ui/Alert';
import { ApiError } from '../../services/api';
import { citizenService } from '../../services/citizenService';
import {
  WASTE_CATEGORIES,
  type AIClassifyResponse,
} from '../../types/complaint';

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

function mapWasteToComplaintCategory(predicted: string): string {
  switch (predicted) {
    case 'Plastic':
      return 'Plastic Waste';
    case 'Organic Waste':
      return 'Organic Waste';
    case 'E-Waste':
      return 'Electronic Waste';
    case 'Construction Waste':
      return 'Construction Waste';
    default:
      return 'Other';
  }
}

export function AiScannerPage() {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState<AIClassifyResponse | null>(null);

  const [correctionCategory, setCorrectionCategory] = useState<string>(WASTE_CATEGORIES[0]);
  const [feedbackNotes, setFeedbackNotes] = useState('');
  const [feedbackSubmitting, setFeedbackSubmitting] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleSelectFile = (selected: File | null) => {
    setError(null);
    setResult(null);
    setFeedbackMessage(null);
    if (!selected) return;

    if (!ALLOWED_TYPES.includes(selected.type)) {
      setError('Unsupported file format. Please upload a JPG, JPEG, PNG, or WebP image.');
      return;
    }
    if (selected.size > MAX_FILE_BYTES) {
      setError('Image exceeds the 10 MB maximum file size.');
      return;
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(selected);
    setPreviewUrl(URL.createObjectURL(selected));
  };

  const handleClassify = async () => {
    if (!file) {
      setError('Please select a waste image before running classification.');
      return;
    }
    setError(null);
    setAnalyzing(true);
    setFeedbackMessage(null);
    try {
      const res = await citizenService.classifyWaste(file);
      setResult(res);
      setCorrectionCategory(res.predicted_category);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Failed to classify the uploaded waste image.'
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const handleFeedbackSubmit = async () => {
    if (!result) return;
    setFeedbackSubmitting(true);
    setError(null);
    try {
      const res = await citizenService.submitAiFeedback({
        classification_id: result.id,
        corrected_category: correctionCategory,
        feedback_notes: feedbackNotes.trim() || undefined,
      });
      setFeedbackMessage(res.message);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Unable to submit category feedback.'
      );
    } finally {
      setFeedbackSubmitting(false);
    }
  };

  const handleCreateComplaint = () => {
    if (!result) return;
    navigate('/citizen/report', {
      state: {
        category: mapWasteToComplaintCategory(result.predicted_category),
        aiPredictedCategory: result.predicted_category,
        aiConfidence: result.confidence,
      },
    });
  };

  return (
    <DashboardLayout
      title="AI Waste Scanner"
      subtitle="Upload a waste photo to classify materials and view disposal guidance"
    >
      <div className="max-w-5xl mx-auto space-y-6">
        {error && <Alert variant="error">{error}</Alert>}

        <div className="grid lg:grid-cols-12 gap-6">
          {/* Upload Panel */}
          <Card className="p-6 lg:col-span-5 space-y-4">
            <div className="flex items-center gap-2 text-emerald-700 font-semibold text-sm">
              <ScanLine className="h-4 w-4" />
              Upload Waste Photograph
            </div>

            {!previewUrl ? (
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-slate-300 rounded-2xl p-8 text-center bg-slate-50/70 hover:border-emerald-400 transition-colors cursor-pointer"
              >
                <UploadCloud className="h-10 w-10 text-emerald-600 mx-auto mb-3" />
                <p className="text-sm font-semibold text-slate-800">
                  Click to choose a waste photo
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  JPG, JPEG, PNG, WebP up to 10 MB
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
                  <img
                    src={previewUrl}
                    alt="Uploaded waste"
                    className="w-full max-h-64 object-contain mx-auto"
                  />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="w-full"
                  onClick={() => fileInputRef.current?.click()}
                >
                  Choose Another Image
                </Button>
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => handleSelectFile(e.target.files?.[0] || null)}
            />

            <Button
              type="button"
              className="w-full"
              size="lg"
              disabled={!file}
              isLoading={analyzing}
              onClick={handleClassify}
            >
              <Cpu className="h-4 w-4" />
              Analyze Waste Image
            </Button>
          </Card>

          {/* Result Panel */}
          <Card className="p-6 lg:col-span-7 space-y-5">
            {!result ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-12 px-4">
                <div className="h-12 w-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3">
                  <Recycle className="h-6 w-6" />
                </div>
                <h3 className="text-base font-bold text-slate-900">
                  Ready for Waste Analysis
                </h3>
                <p className="text-sm text-slate-500 max-w-md mt-1">
                  Upload a photo of waste to receive material classification, confidence
                  level, handling instructions, and recycling guidance.
                </p>
              </div>
            ) : (
              <div className="space-y-5">
                <Alert
                  variant={result.is_demo_mode ? 'info' : 'success'}
                  title={
                    result.is_demo_mode
                      ? `Heuristic Mode: ${result.model_version}`
                      : `Deep-Learning Model Active: ${result.model_version}`
                  }
                >
                  {result.mode_notice}
                </Alert>

                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
                  <div>
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Predicted Category
                    </span>
                    <h3 className="text-2xl font-bold text-slate-900 mt-0.5">
                      {result.predicted_category}
                    </h3>
                  </div>
                  <div className="text-right">
                    <span className="text-xs text-slate-500 block">Confidence</span>
                    <span className="text-xl font-extrabold text-emerald-700">
                      {Math.round(result.confidence * 100)}%
                    </span>
                  </div>
                </div>

                {result.confidence_tier === 'moderate' && (
                  <Alert variant="warning">
                    Moderate confidence: Classification may not be completely accurate.
                    Verify before disposal.
                  </Alert>
                )}

                {result.confidence_tier === 'low' && (
                  <Alert variant="warning" title="Low Confidence">
                    AI is uncertain about this image. Please select the correct category or
                    request manual verification.
                  </Alert>
                )}

                {result.hazard_warning && (
                  <Alert variant="error" title="Hazard Warning">
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>{result.hazard_warning}</span>
                    </div>
                  </Alert>
                )}

                <div className="grid sm:grid-cols-2 gap-4 text-sm">
                  <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-4">
                    <p className="font-bold text-slate-900 mb-1">
                      Waste Handling Instructions
                    </p>
                    <p className="text-slate-600 text-xs leading-relaxed">
                      {result.handling_instructions}
                    </p>
                  </div>
                  <div className="rounded-xl bg-emerald-50/60 border border-emerald-200/70 p-4">
                    <p className="font-bold text-slate-900 mb-1">
                      Recycling Recommendation
                    </p>
                    <p className="text-slate-700 text-xs leading-relaxed">
                      {result.recycling_recommendation}
                    </p>
                  </div>
                </div>

                {/* Correction / Feedback */}
                <div className="rounded-xl border border-slate-200 p-4 space-y-3">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-600">
                    Incorrect Classification? Report Correct Category
                  </p>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <select
                      aria-label="Select correct waste category"
                      value={correctionCategory}
                      onChange={(e) => setCorrectionCategory(e.target.value)}
                      className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                    >
                      {WASTE_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={feedbackNotes}
                      onChange={(e) => setFeedbackNotes(e.target.value)}
                      placeholder="Optional note (e.g., PET bottle)"
                      className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      isLoading={feedbackSubmitting}
                      onClick={handleFeedbackSubmit}
                    >
                      Submit Category Correction
                    </Button>
                    <Button type="button" size="sm" onClick={handleCreateComplaint}>
                      <Camera className="h-4 w-4" />
                      Create Complaint from Scan
                    </Button>
                  </div>
                  {feedbackMessage && (
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                      <CheckCircle2 className="h-4 w-4" />
                      {feedbackMessage}
                    </div>
                  )}
                </div>
              </div>
            )}
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
}
