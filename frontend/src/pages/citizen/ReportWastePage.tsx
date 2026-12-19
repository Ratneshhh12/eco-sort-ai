import { useEffect, useRef, useState, type DragEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  LocateFixed,
  MapPin,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Alert } from '../../components/ui/Alert';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { ApiError } from '../../services/api';
import { citizenService } from '../../services/citizenService';
import {
  COMPLAINT_CATEGORIES,
  PRIORITY_LABELS,
  type Complaint,
  type ComplaintPriority,
} from '../../types/complaint';

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const STEPS = [
  'Waste Issue',
  'Details',
  'Image Upload',
  'Location',
  'Review & Submit',
];

interface LocationStatePrefill {
  category?: string;
  aiPredictedCategory?: string;
  aiConfidence?: number;
}

export function ReportWastePage() {
  const location = useLocation();
  const prefill = (location.state as LocationStatePrefill | null) || null;

  const [step, setStep] = useState(0);
  const [category, setCategory] = useState<string>(
    prefill?.category && COMPLAINT_CATEGORIES.includes(prefill.category as (typeof COMPLAINT_CATEGORIES)[number])
      ? prefill.category
      : COMPLAINT_CATEGORIES[0]
  );
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<ComplaintPriority>('medium');
  const [quantityEstimate, setQuantityEstimate] = useState('');

  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [ward, setWard] = useState('');
  const [landmark, setLandmark] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [geoStatus, setGeoStatus] = useState<string | null>(null);

  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittedComplaint, setSubmittedComplaint] = useState<Complaint | null>(null);

  useEffect(() => {
    return () => {
      if (imagePreview) URL.revokeObjectURL(imagePreview);
    };
  }, [imagePreview]);

  const handleFileSelect = (file: File | null) => {
    setImageError(null);
    if (!file) return;

    if (!ALLOWED_TYPES.includes(file.type)) {
      setImageError('Invalid file type. Please select a JPG, JPEG, PNG, or WebP image.');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setImageError('File size exceeds the 10 MB limit.');
      return;
    }

    if (imagePreview) URL.revokeObjectURL(imagePreview);
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const handleRemoveImage = () => {
    if (imagePreview) URL.revokeObjectURL(imagePreview);
    setImageFile(null);
    setImagePreview(null);
    setImageError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0] || null;
    handleFileSelect(file);
  };

  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      setGeoStatus('Browser geolocation is not supported on this device.');
      return;
    }
    setGeoStatus('Requesting location...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(pos.coords.latitude.toFixed(6));
        setLongitude(pos.coords.longitude.toFixed(6));
        setGeoStatus('Coordinates captured. You can adjust them manually below.');
      },
      () => {
        setGeoStatus(
          'Location permission was declined or unavailable. Please enter your address manually.'
        );
      },
      { timeout: 8000 }
    );
  };

  const validateCurrentStep = (): boolean => {
    setFormError(null);
    if (step === 1) {
      if (title.trim().length < 4) {
        setFormError('Complaint title must be at least 4 characters.');
        return false;
      }
      if (description.trim().length < 10) {
        setFormError('Detailed description must be at least 10 characters.');
        return false;
      }
    }
    if (step === 3) {
      if (address.trim().length < 4) {
        setFormError('Please enter a street address (at least 4 characters).');
        return false;
      }
      if (city.trim().length < 2) {
        setFormError('Please enter a city.');
        return false;
      }
      if (ward.trim().length < 1) {
        setFormError('Please enter a ward or zone.');
        return false;
      }
      if (latitude.trim() && Number.isNaN(Number(latitude))) {
        setFormError('Latitude must be a valid number.');
        return false;
      }
      if (longitude.trim() && Number.isNaN(Number(longitude))) {
        setFormError('Longitude must be a valid number.');
        return false;
      }
    }
    return true;
  };

  const nextStep = () => {
    if (validateCurrentStep()) {
      setStep((s) => Math.min(STEPS.length - 1, s + 1));
    }
  };

  const prevStep = () => {
    setFormError(null);
    setStep((s) => Math.max(0, s - 1));
  };

  const handleSubmit = async () => {
    setFormError(null);
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('title', title.trim());
      fd.append('description', description.trim());
      fd.append('category', category);
      fd.append('priority', priority);
      if (quantityEstimate.trim()) fd.append('quantity_estimate', quantityEstimate.trim());
      fd.append('address', address.trim());
      fd.append('city', city.trim());
      fd.append('ward', ward.trim());
      if (landmark.trim()) fd.append('landmark', landmark.trim());
      if (latitude.trim()) fd.append('latitude', latitude.trim());
      if (longitude.trim()) fd.append('longitude', longitude.trim());
      if (prefill?.aiPredictedCategory) {
        fd.append('ai_predicted_category', prefill.aiPredictedCategory);
      }
      if (typeof prefill?.aiConfidence === 'number') {
        fd.append('ai_confidence', String(prefill.aiConfidence));
      }
      if (imageFile) {
        fd.append('image', imageFile);
      }

      const created = await citizenService.createComplaint(fd);
      setSubmittedComplaint(created);
    } catch (err) {
      setFormError(
        err instanceof ApiError
          ? err.message
          : 'Failed to submit complaint. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedComplaint) {
    return (
      <DashboardLayout
        title="Report Waste"
        subtitle="Complaint submission confirmation"
      >
        <Card className="max-w-2xl mx-auto p-6 sm:p-8 text-center space-y-5">
          <div className="mx-auto h-14 w-14 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-slate-900">
              Your complaint has been submitted successfully.
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Your municipal waste report has been recorded and queued for review.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-left grid sm:grid-cols-2 gap-3 text-sm">
            <div>
              <span className="text-xs text-slate-500 block">Complaint ID</span>
              <span className="font-mono font-bold text-emerald-700">
                {submittedComplaint.complaint_number}
              </span>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">Category</span>
              <span className="font-semibold text-slate-900">
                {submittedComplaint.category}
              </span>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">Submission Date</span>
              <span className="font-semibold text-slate-900">
                {new Date(submittedComplaint.created_at).toLocaleString()}
              </span>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">Current Status</span>
              <div className="mt-0.5">
                <StatusBadge status={submittedComplaint.status} />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link to={`/citizen/complaints/${submittedComplaint.id}`}>
              <Button>Track Complaint</Button>
            </Link>
            <Link to="/citizen/dashboard">
              <Button variant="outline">Back to Dashboard</Button>
            </Link>
          </div>
        </Card>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout
      title="Report Waste"
      subtitle="Submit a waste complaint with photo evidence and location details"
    >
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Stepper */}
        <Card className="p-4">
          <div className="grid grid-cols-5 gap-2">
            {STEPS.map((label, idx) => (
              <div key={label} className="flex flex-col items-center text-center">
                <div
                  className={`h-8 w-8 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${
                    idx < step
                      ? 'bg-emerald-600 text-white'
                      : idx === step
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-400'
                  }`}
                >
                  {idx + 1}
                </div>
                <span
                  className={`mt-1.5 text-[11px] font-medium hidden sm:block ${
                    idx <= step ? 'text-slate-800' : 'text-slate-400'
                  }`}
                >
                  {label}
                </span>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-6 sm:p-8 space-y-6">
          {formError && <Alert variant="error">{formError}</Alert>}

          {/* Step 1: Waste Issue */}
          {step === 0 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Step 1: Select Waste Issue Category
                </h2>
                <p className="text-sm text-slate-600">
                  Choose the category that best describes the waste issue.
                </p>
              </div>
              <div className="grid sm:grid-cols-3 gap-3">
                {COMPLAINT_CATEGORIES.map((cat) => {
                  const selected = category === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={`p-3.5 rounded-xl border text-left text-sm font-semibold transition-all cursor-pointer ${
                        selected
                          ? 'border-emerald-600 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-500/20'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Step 2: Details */}
          {step === 1 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Step 2: Complaint Details
                </h2>
                <p className="text-sm text-slate-600">
                  Provide clear details to help municipal crews respond accurately.
                </p>
              </div>

              <div>
                <label htmlFor="title" className="block text-sm font-medium text-slate-800 mb-1">
                  Complaint title *
                </label>
                <input
                  id="title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Overflowing community bin near Main Market"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:border-emerald-500 focus:ring-emerald-500/20"
                />
              </div>

              <div>
                <label
                  htmlFor="description"
                  className="block text-sm font-medium text-slate-800 mb-1"
                >
                  Detailed description *
                </label>
                <textarea
                  id="description"
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe the waste volume, duration, and any access notes..."
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:border-emerald-500 focus:ring-emerald-500/20"
                />
              </div>

              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <label
                    htmlFor="category-select"
                    className="block text-sm font-medium text-slate-800 mb-1"
                  >
                    Waste category
                  </label>
                  <select
                    id="category-select"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white"
                  >
                    {COMPLAINT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="priority-select"
                    className="block text-sm font-medium text-slate-800 mb-1"
                  >
                    Priority suggestion
                  </label>
                  <select
                    id="priority-select"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as ComplaintPriority)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white"
                  >
                    {(Object.keys(PRIORITY_LABELS) as ComplaintPriority[]).map((p) => (
                      <option key={p} value={p}>
                        {PRIORITY_LABELS[p]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="quantity"
                    className="block text-sm font-medium text-slate-800 mb-1"
                  >
                    Quantity estimate (optional)
                  </label>
                  <input
                    id="quantity"
                    type="text"
                    value={quantityEstimate}
                    onChange={(e) => setQuantityEstimate(e.target.value)}
                    placeholder="e.g., 3 large bags"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Step 3: Image Upload */}
          {step === 2 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Step 3: Upload Photograph (Optional)
                </h2>
                <p className="text-sm text-slate-600">
                  JPG, JPEG, PNG, or WebP up to 10 MB.
                </p>
              </div>

              {imageError && <Alert variant="error">{imageError}</Alert>}

              {!imagePreview ? (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={`border-2 border-dashed rounded-2xl p-10 text-center cursor-pointer transition-colors ${
                    isDragging
                      ? 'border-emerald-500 bg-emerald-50/70'
                      : 'border-slate-300 bg-slate-50/70 hover:border-emerald-400'
                  }`}
                >
                  <UploadCloud className="h-10 w-10 text-emerald-600 mx-auto mb-3" />
                  <p className="text-sm font-semibold text-slate-800">
                    Drag and drop an image here, or click to browse
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Maximum file size: 10 MB
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
                    <img
                      src={imagePreview}
                      alt="Selected waste preview"
                      className="w-full max-h-72 object-contain mx-auto"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs text-slate-600">
                      {imageFile?.name} (
                      {((imageFile?.size ?? 0) / (1024 * 1024)).toFixed(2)} MB)
                    </span>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => fileInputRef.current?.click()}
                      >
                        Replace Image
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="danger"
                        onClick={handleRemoveImage}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remove
                      </Button>
                    </div>
                  </div>
                </div>
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => handleFileSelect(e.target.files?.[0] || null)}
              />
            </div>
          )}

          {/* Step 4: Location */}
          {step === 3 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Step 4: Location Details
                  </h2>
                  <p className="text-sm text-slate-600">
                    Enter the waste location manually or optionally detect coordinates.
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleDetectLocation}
                >
                  <LocateFixed className="h-4 w-4" />
                  Use Current Location
                </Button>
              </div>

              {geoStatus && <Alert variant="info">{geoStatus}</Alert>}

              <div>
                <label htmlFor="address" className="block text-sm font-medium text-slate-800 mb-1">
                  Street address *
                </label>
                <input
                  id="address"
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="42 Green Park Avenue"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                />
              </div>

              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="city" className="block text-sm font-medium text-slate-800 mb-1">
                    City *
                  </label>
                  <input
                    id="city"
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Bengaluru"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="ward" className="block text-sm font-medium text-slate-800 mb-1">
                    Ward / Zone *
                  </label>
                  <input
                    id="ward"
                    type="text"
                    value={ward}
                    onChange={(e) => setWard(e.target.value)}
                    placeholder="Ward 14"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="landmark" className="block text-sm font-medium text-slate-800 mb-1">
                    Landmark (optional)
                  </label>
                  <input
                    id="landmark"
                    type="text"
                    value={landmark}
                    onChange={(e) => setLandmark(e.target.value)}
                    placeholder="Near Metro Gate 2"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="lat" className="block text-sm font-medium text-slate-800 mb-1">
                    Latitude (optional)
                  </label>
                  <input
                    id="lat"
                    type="text"
                    value={latitude}
                    onChange={(e) => setLatitude(e.target.value)}
                    placeholder="e.g., 12.971599"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="lng" className="block text-sm font-medium text-slate-800 mb-1">
                    Longitude (optional)
                  </label>
                  <input
                    id="lng"
                    type="text"
                    value={longitude}
                    onChange={(e) => setLongitude(e.target.value)}
                    placeholder="e.g., 77.594566"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Step 5: Review & Submit */}
          {step === 4 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Step 5: Review &amp; Submit
                </h2>
                <p className="text-sm text-slate-600">
                  Verify all complaint details before submitting.
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 space-y-3 text-sm">
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <span className="text-xs text-slate-500 block">Category</span>
                    <span className="font-semibold text-slate-900">{category}</span>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500 block">Priority</span>
                    <span className="font-semibold text-slate-900">
                      {PRIORITY_LABELS[priority]}
                    </span>
                  </div>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">Title</span>
                  <span className="font-semibold text-slate-900">{title}</span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">Description</span>
                  <p className="text-slate-700">{description}</p>
                </div>
                <div className="flex items-start gap-2 pt-1">
                  <MapPin className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span className="text-slate-700">
                    {address}, {ward}, {city}
                    {landmark ? ` (${landmark})` : ''}
                  </span>
                </div>
                {imagePreview && (
                  <div className="pt-2">
                    <span className="text-xs text-slate-500 block mb-1.5">
                      Attached Photo
                    </span>
                    <img
                      src={imagePreview}
                      alt="Review preview"
                      className="h-36 rounded-xl border border-slate-200 object-cover"
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Navigation Footer */}
          <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
            <Button
              type="button"
              variant="outline"
              onClick={prevStep}
              disabled={step === 0 || submitting}
            >
              <ArrowLeft className="h-4 w-4" />
              Previous
            </Button>

            {step < STEPS.length - 1 ? (
              <Button type="button" onClick={nextStep}>
                Next Step
                <ArrowRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button type="button" onClick={handleSubmit} isLoading={submitting}>
                Submit Complaint
              </Button>
            )}
          </div>
        </Card>
      </div>
    </DashboardLayout>
  );
}
