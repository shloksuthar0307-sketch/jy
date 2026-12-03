import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../services/api';
import { Category } from '../types';
import {
  TextureCard,
  TextAnimate,
  RevealSection,
  LuxuryButton,
  LuxuryInput,
  LuxuryTextarea,
} from '../components/cult';
import { Upload, CheckCircle2, AlertCircle, FileText, X } from 'lucide-react';

const MAX_FILES = 5;
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB
const MAX_TOTAL_UPLOAD_SIZE = 15 * 1024 * 1024; // 15 MB
const ALLOWED_EXTENSIONS = new Set(['pdf', 'png', 'jpg', 'jpeg', 'dwg', 'dxf', 'step', 'stp']);

export const CustomQuotePage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategory, setSelectedCategory] = useState(searchParams.get('category') || '');
  const [formData, setFormData] = useState({
    customer_name: '',
    customer_email: '',
    customer_phone: '',
    dimensions_text: '',
    material_preference: '',
    finish_preference: '',
    installation_required: false,
    project_location: '',
    additional_notes: '',
  });
  const [files, setFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [successInfo, setSuccessInfo] = useState<{ quote_number: string; message: string } | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    api.get('/categories/').then((res) => {
      const cats: Category[] = res.data;
      setCategories(cats);
      if (cats.length > 0) {
        const param = searchParams.get('category') || '';
        const matched = cats.find((c) => c.id === param || c.slug === param);
        setSelectedCategory(matched ? matched.id : cats[0].id);
      }
    });
  }, []);

  const handleFilesChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const incoming = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = '';
    if (incoming.length === 0) return;

    setErrorMsg('');
    const nextFiles = [...files];

    for (const file of incoming) {
      const ext = file.name.split('.').pop()?.toLowerCase() || '';
      if (!ALLOWED_EXTENSIONS.has(ext)) {
        setErrorMsg(`File "${file.name}" has an unsupported format. Allowed: PDF, PNG, JPG, DWG, DXF, STEP.`);
        return;
      }
      if (file.size > MAX_FILE_SIZE) {
        setErrorMsg(`File "${file.name}" exceeds the 10 MB per-file limit.`);
        return;
      }
      nextFiles.push(file);
    }

    if (nextFiles.length > MAX_FILES) {
      setErrorMsg(`Maximum ${MAX_FILES} attachments are allowed per quote request.`);
      return;
    }

    const totalBytes = nextFiles.reduce((sum, f) => sum + f.size, 0);
    if (totalBytes > MAX_TOTAL_UPLOAD_SIZE) {
      setErrorMsg('Total attachment size cannot exceed 15 MB.');
      return;
    }

    setFiles(nextFiles);
  };

  const handleRemoveFile = (index: number) => {
    setFiles((prev) => prev.filter((_, idx) => idx !== index));
    setErrorMsg('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (files.length > MAX_FILES) {
      setErrorMsg(`Maximum ${MAX_FILES} attachments are allowed per quote request.`);
      return;
    }
    if (files.some((f) => f.size > MAX_FILE_SIZE)) {
      setErrorMsg('One or more files exceed the 10 MB per-file limit.');
      return;
    }
    if (files.reduce((sum, f) => sum + f.size, 0) > MAX_TOTAL_UPLOAD_SIZE) {
      setErrorMsg('Total attachment size cannot exceed 15 MB.');
      return;
    }

    setSubmitting(true);

    try {
      const payload = new FormData();
      payload.append('category_id', selectedCategory);
      payload.append('customer_name', formData.customer_name);
      payload.append('customer_email', formData.customer_email);
      payload.append('customer_phone', formData.customer_phone);
      payload.append('dimensions_text', formData.dimensions_text);
      payload.append('material_preference', formData.material_preference);
      payload.append('finish_preference', formData.finish_preference);
      payload.append('installation_required', String(formData.installation_required));
      payload.append('project_location', formData.project_location);
      payload.append('additional_notes', formData.additional_notes);

      for (const file of files) {
        payload.append('attachments', file);
      }

      const res = await api.post('/quotes/', payload, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      setSuccessInfo({
        quote_number: res.data.quote_number,
        message: res.data.message,
      });
    } catch (err: any) {
      setErrorMsg(err.response?.data?.error || 'Failed to submit quote inquiry. Please verify all fields.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-[#11100E] text-[#F8F4EE] min-h-screen py-16">
      <div className="max-w-4xl mx-auto px-4 space-y-12">
        <RevealSection className="text-center space-y-3">
          <span className="text-[11px] uppercase tracking-[0.26em] text-[#DCC7A1] font-medium block">
            Bespoke Architectural Studio
          </span>
          <TextAnimate
            as="h1"
            text="Request a Custom Quotation"
            highlightWords={['Custom']}
            className="text-3xl sm:text-5xl"
          />
          <p className="text-sm text-[#B9AD9D] max-w-xl mx-auto font-light leading-relaxed">
            Submit dimensional requirements, CAD drawings, or finishes. Our engineering estimators in Ahmedabad review all specifications and return formal line-item pricing within 4 business hours.
          </p>
        </RevealSection>

        {successInfo ? (
          <RevealSection>
            <TextureCard innerFrame className="p-8 sm:p-14 text-center space-y-6">
              <div className="w-16 h-16 bg-[#11100E] text-[#DCC7A1] border border-[#3B3027] rounded-full flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div className="space-y-2">
                <h3 className="font-serif text-3xl text-[#F8F4EE]">Enquiry Successfully Registered</h3>
                <p className="text-sm text-[#B9AD9D] font-light">{successInfo.message}</p>
              </div>
              <div className="inline-block bg-[#11100E] border border-[#3B3027] px-6 py-3 rounded-sm text-sm font-mono font-medium text-[#DCC7A1]">
                Quote Reference: {successInfo.quote_number}
              </div>
              <div className="pt-4">
                <LuxuryButton
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setSuccessInfo(null);
                    setFormData({
                      customer_name: '',
                      customer_email: '',
                      customer_phone: '',
                      dimensions_text: '',
                      material_preference: '',
                      finish_preference: '',
                      installation_required: false,
                      project_location: '',
                      additional_notes: '',
                    });
                    setFiles([]);
                  }}
                >
                  Submit Another Project Enquiry
                </LuxuryButton>
              </div>
            </TextureCard>
          </RevealSection>
        ) : (
          <RevealSection delay={0.08}>
            <TextureCard className="p-6 sm:p-10">
              <form onSubmit={handleSubmit} className="space-y-8">
                {errorMsg && (
                  <div className="p-4 bg-[#6F4E37]/25 border border-[#6F4E37] rounded-sm text-xs text-[#F8F4EE] flex items-center gap-2.5">
                    <AlertCircle className="w-4 h-4 text-[#DCC7A1] shrink-0" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {/* Section 1: Category */}
                <div className="space-y-3">
                  <label className="text-[11px] uppercase tracking-[0.2em] font-medium text-[#DCC7A1] block">
                    01 // Select Architectural Category *
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {categories.map((c) => (
                      <button
                        type="button"
                        key={c.id}
                        onClick={() => setSelectedCategory(c.id)}
                        className={`p-3.5 text-left border rounded-sm text-xs transition-all duration-300 ${
                          selectedCategory === c.id
                            ? 'border-[#DCC7A1] bg-[#11100E] font-medium text-[#F8F4EE]'
                            : 'border-[#3B3027] bg-[#1C1916] text-[#B9AD9D] hover:border-[#6F4E37]'
                        }`}
                      >
                        {c.name}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Section 2: Dimensions & Finishes */}
                <div className="space-y-4 pt-6 border-t border-[#3B3027]">
                  <label className="text-[11px] uppercase tracking-[0.2em] font-medium text-[#DCC7A1] block">
                    02 // Dimensions &amp; Material Preferences *
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <LuxuryInput
                      label="Required Dimensions (e.g. 2400mm H x 1200mm W) *"
                      type="text"
                      required
                      value={formData.dimensions_text}
                      onChange={(e) => setFormData({ ...formData, dimensions_text: e.target.value })}
                      placeholder="Height x Width x Depth in mm"
                    />
                    <LuxuryInput
                      label="Material Preference"
                      type="text"
                      value={formData.material_preference}
                      onChange={(e) => setFormData({ ...formData, material_preference: e.target.value })}
                      placeholder="e.g. Solid Extruded Architectural Brass"
                    />
                    <LuxuryInput
                      label="Finish Preference"
                      type="text"
                      value={formData.finish_preference}
                      onChange={(e) => setFormData({ ...formData, finish_preference: e.target.value })}
                      placeholder="e.g. PVD Champagne Beige, Matte Charcoal"
                    />
                    <LuxuryInput
                      label="Project Site Location (City / State) *"
                      type="text"
                      required
                      value={formData.project_location}
                      onChange={(e) => setFormData({ ...formData, project_location: e.target.value })}
                      placeholder="e.g. Ahmedabad, Gujarat"
                    />
                  </div>

                  <label className="flex items-center gap-2.5 pt-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.installation_required}
                      onChange={(e) => setFormData({ ...formData, installation_required: e.target.checked })}
                      className="rounded-sm border-[#3B3027] bg-[#11100E] accent-[#DCC7A1]"
                    />
                    <span className="text-xs text-[#B9AD9D]">
                      Include On-Site Turnkey Installation Service in India
                    </span>
                  </label>
                </div>

                {/* Section 3: File Uploads */}
                <div className="space-y-3 pt-6 border-t border-[#3B3027]">
                  <label className="text-[11px] uppercase tracking-[0.2em] font-medium text-[#DCC7A1] block">
                    03 // Architectural Renders / CAD Blueprints (Optional)
                  </label>
                  <div className="border border-dashed border-[#3B3027] bg-[#11100E] p-8 text-center rounded-sm hover:border-[#DCC7A1] transition-colors cursor-pointer relative">
                    <Upload className="w-7 h-7 text-[#DCC7A1] mx-auto mb-2.5" />
                    <p className="text-xs text-[#F8F4EE]">Drag &amp; drop files or click to browse</p>
                    <p className="text-[11px] text-[#B9AD9D] mt-1 font-light">
                      Supports PDF, DWG, DXF, STEP, PNG, JPG (Max 5 files, 10MB each, 15MB total)
                    </p>
                    <input
                      type="file"
                      multiple
                      accept=".pdf,.png,.jpg,.jpeg,.dwg,.dxf,.step,.stp"
                      onChange={handleFilesChange}
                      aria-label="Upload architectural renders or CAD blueprints"
                      className="absolute inset-0 opacity-0 cursor-pointer"
                    />
                  </div>
                  {files.length > 0 && (
                    <div className="text-xs text-[#B9AD9D] space-y-1.5 pt-1">
                      {files.map((f, i) => (
                        <div
                          key={`${f.name}-${f.size}-${i}`}
                          className="flex items-center justify-between gap-2 px-3 py-2 bg-[#11100E] border border-[#3B3027] rounded-sm text-[#DCC7A1]"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <FileText className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">
                              {f.name} ({(f.size / 1024 / 1024).toFixed(2)} MB)
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveFile(i)}
                            aria-label={`Remove ${f.name}`}
                            className="p-1 text-[#B9AD9D] hover:text-[#F8F4EE] rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DCC7A1]"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Section 4: Contact Info */}
                <div className="space-y-4 pt-6 border-t border-[#3B3027]">
                  <label className="text-[11px] uppercase tracking-[0.2em] font-medium text-[#DCC7A1] block">
                    04 // Client Contact Details *
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <LuxuryInput
                      label="Full Name / Studio *"
                      type="text"
                      required
                      value={formData.customer_name}
                      onChange={(e) => setFormData({ ...formData, customer_name: e.target.value })}
                      placeholder="e.g. Ar. Rajesh Mehta"
                    />
                    <LuxuryInput
                      label="Email Address *"
                      type="email"
                      required
                      value={formData.customer_email}
                      onChange={(e) => setFormData({ ...formData, customer_email: e.target.value })}
                      placeholder="name@architects.in"
                    />
                    <LuxuryInput
                      label="Mobile Number *"
                      type="tel"
                      required
                      value={formData.customer_phone}
                      onChange={(e) => setFormData({ ...formData, customer_phone: e.target.value })}
                      placeholder="+91 98765 43210"
                    />
                  </div>

                  <LuxuryTextarea
                    label="Special Design Notes or Structural Requirements"
                    rows={3}
                    value={formData.additional_notes}
                    onChange={(e) => setFormData({ ...formData, additional_notes: e.target.value })}
                    placeholder="Mention wall backing type, electrical conduit point, or custom patterns..."
                  />
                </div>

                <LuxuryButton
                  type="submit"
                  variant="primary"
                  size="lg"
                  disabled={submitting}
                  className="w-full"
                >
                  {submitting ? 'Submitting Specifications...' : 'Submit Custom Project Enquiry'}
                </LuxuryButton>
              </form>
            </TextureCard>
          </RevealSection>
        )}
      </div>
    </div>
  );
};
