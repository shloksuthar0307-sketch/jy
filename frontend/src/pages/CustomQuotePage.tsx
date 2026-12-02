import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../services/api';
import { Category } from '../types';
import { Upload, CheckCircle2, AlertCircle, FileText } from 'lucide-react';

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
  const [files, setFiles] = useState<FileList | null>(null);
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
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

      if (files) {
        for (let i = 0; i < files.length; i++) {
          payload.append('attachments', files[i]);
        }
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
        <div className="text-center space-y-3">
          <span className="text-[11px] uppercase tracking-[0.25em] text-[#DCC7A1] font-semibold">
            Bespoke Architectural Pipeline
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl text-[#F8F4EE]">
            Request a Custom Quotation
          </h1>
          <p className="text-sm text-[#B9AD9D] max-w-xl mx-auto font-light leading-relaxed">
            Submit dimensional requirements, CAD drawings, or finishes. Our engineering estimators in Ahmedabad review all specifications and return formal line-item pricing within 4 business hours.
          </p>
        </div>

        {successInfo ? (
          <div className="bg-[#1C1916] border border-[#3B3027] p-8 sm:p-12 text-center rounded-sm space-y-6">
            <div className="w-16 h-16 bg-[#11100E] text-[#DCC7A1] border border-[#3B3027] rounded-full flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-10 h-10" />
            </div>
            <div className="space-y-2">
              <h3 className="font-serif text-2xl text-[#F8F4EE]">Enquiry Successfully Registered</h3>
              <p className="text-sm text-[#B9AD9D] font-light">{successInfo.message}</p>
            </div>
            <div className="inline-block bg-[#11100E] border border-[#3B3027] px-6 py-3 rounded text-sm font-mono font-semibold text-[#DCC7A1]">
              Quote Reference: {successInfo.quote_number}
            </div>
            <div className="pt-4">
              <button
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
                  setFiles(null);
                }}
                className="text-xs uppercase tracking-wider font-semibold text-[#DCC7A1] hover:text-[#E7D5B5] underline"
              >
                Submit Another Project Enquiry &rarr;
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="bg-[#1C1916] border border-[#3B3027] p-8 sm:p-10 rounded-sm space-y-8">
            {errorMsg && (
              <div className="p-4 bg-red-950/40 border border-red-800 rounded text-xs text-red-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Section 1: Category */}
            <div className="space-y-3">
              <label className="text-xs uppercase tracking-wider font-semibold text-[#F8F4EE] block">
                1. Select Architectural Category *
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {categories.map((c) => (
                  <button
                    type="button"
                    key={c.id}
                    onClick={() => setSelectedCategory(c.id)}
                    className={`p-3 text-left border rounded-sm text-xs transition-colors ${
                      selectedCategory === c.id
                        ? 'border-[#DCC7A1] bg-[#11100E] font-semibold text-[#F8F4EE]'
                        : 'border-[#3B3027] bg-[#1C1916] text-[#B9AD9D] hover:border-[#6F4E37]'
                    }`}
                  >
                    {c.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Section 2: Dimensions & Finishes */}
            <div className="space-y-4">
              <label className="text-xs uppercase tracking-wider font-semibold text-[#F8F4EE] block">
                2. Dimensions & Material Preferences *
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <span className="text-[11px] text-[#B9AD9D] block mb-1">Required Dimensions (e.g. 2400mm H x 1200mm W) *</span>
                  <input
                    type="text"
                    required
                    value={formData.dimensions_text}
                    onChange={(e) => setFormData({ ...formData, dimensions_text: e.target.value })}
                    placeholder="Height x Width x Depth in mm"
                    className="w-full text-xs bg-[#11100E] text-[#F8F4EE] placeholder-[#B9AD9D]/60 border border-[#3B3027] p-3 rounded-sm focus:outline-none focus:border-[#DCC7A1]"
                  />
                </div>
                <div>
                  <span className="text-[11px] text-[#B9AD9D] block mb-1">Material Preference (Solid Brass, Aluminum, Fluted Glass)</span>
                  <input
                    type="text"
                    value={formData.material_preference}
                    onChange={(e) => setFormData({ ...formData, material_preference: e.target.value })}
                    placeholder="e.g. Solid Extruded Architectural Brass"
                    className="w-full text-xs bg-[#11100E] text-[#F8F4EE] placeholder-[#B9AD9D]/60 border border-[#3B3027] p-3 rounded-sm focus:outline-none focus:border-[#DCC7A1]"
                  />
                </div>
                <div>
                  <span className="text-[11px] text-[#B9AD9D] block mb-1">Finish Preference</span>
                  <input
                    type="text"
                    value={formData.finish_preference}
                    onChange={(e) => setFormData({ ...formData, finish_preference: e.target.value })}
                    placeholder="e.g. PVD Champagne Gold, Matte Black, Satin Brass"
                    className="w-full text-xs bg-[#11100E] text-[#F8F4EE] placeholder-[#B9AD9D]/60 border border-[#3B3027] p-3 rounded-sm focus:outline-none focus:border-[#DCC7A1]"
                  />
                </div>
                <div>
                  <span className="text-[11px] text-[#B9AD9D] block mb-1">Project Site Location (City / State) *</span>
                  <input
                    type="text"
                    required
                    value={formData.project_location}
                    onChange={(e) => setFormData({ ...formData, project_location: e.target.value })}
                    placeholder="e.g. Ahmedabad, Gujarat"
                    className="w-full text-xs bg-[#11100E] text-[#F8F4EE] placeholder-[#B9AD9D]/60 border border-[#3B3027] p-3 rounded-sm focus:outline-none focus:border-[#DCC7A1]"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 pt-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.installation_required}
                  onChange={(e) => setFormData({ ...formData, installation_required: e.target.checked })}
                  className="rounded border-[#3B3027] bg-[#11100E] text-[#DCC7A1] focus:ring-[#DCC7A1]"
                />
                <span className="text-xs text-[#B9AD9D]">Include On-Site Turnkey Installation Service in India</span>
              </label>
            </div>

            {/* Section 3: File Uploads */}
            <div className="space-y-2">
              <label className="text-xs uppercase tracking-wider font-semibold text-[#F8F4EE] block">
                3. Architectural Renders / CAD Blueprints (Optional)
              </label>
              <div className="border border-dashed border-[#3B3027] bg-[#11100E] p-6 text-center rounded-sm hover:border-[#DCC7A1] transition-colors cursor-pointer relative">
                <Upload className="w-8 h-8 text-[#DCC7A1] mx-auto mb-2" />
                <p className="text-xs text-[#F8F4EE]">Drag & drop files or click to browse</p>
                <p className="text-[10px] text-[#B9AD9D] mt-1">Supports PDF, DWG, DXF, PNG, JPG (Max 15MB)</p>
                <input
                  type="file"
                  multiple
                  onChange={(e) => setFiles(e.target.files)}
                  className="absolute inset-0 opacity-0 cursor-pointer"
                />
              </div>
              {files && files.length > 0 && (
                <div className="text-xs text-[#B9AD9D] space-y-1 pt-1">
                  {Array.from(files).map((f, i) => (
                    <div key={i} className="flex items-center gap-1.5 text-[#DCC7A1]">
                      <FileText className="w-3.5 h-3.5" />
                      <span>{f.name} ({(f.size / 1024 / 1024).toFixed(2)} MB)</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Section 4: Contact Info */}
            <div className="space-y-4 pt-4 border-t border-[#3B3027]">
              <label className="text-xs uppercase tracking-wider font-semibold text-[#F8F4EE] block">
                4. Client Contact Details *
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <span className="text-[11px] text-[#B9AD9D] block mb-1">Full Name / Studio *</span>
                  <input
                    type="text"
                    required
                    value={formData.customer_name}
                    onChange={(e) => setFormData({ ...formData, customer_name: e.target.value })}
                    placeholder="e.g. Ar. Rajesh Mehta"
                    className="w-full text-xs bg-[#11100E] text-[#F8F4EE] placeholder-[#B9AD9D]/60 border border-[#3B3027] p-3 rounded-sm focus:outline-none focus:border-[#DCC7A1]"
                  />
                </div>
                <div>
                  <span className="text-[11px] text-[#B9AD9D] block mb-1">Email Address *</span>
                  <input
                    type="email"
                    required
                    value={formData.customer_email}
                    onChange={(e) => setFormData({ ...formData, customer_email: e.target.value })}
                    placeholder="name@architects.in"
                    className="w-full text-xs bg-[#11100E] text-[#F8F4EE] placeholder-[#B9AD9D]/60 border border-[#3B3027] p-3 rounded-sm focus:outline-none focus:border-[#DCC7A1]"
                  />
                </div>
                <div>
                  <span className="text-[11px] text-[#B9AD9D] block mb-1">Mobile Number *</span>
                  <input
                    type="tel"
                    required
                    value={formData.customer_phone}
                    onChange={(e) => setFormData({ ...formData, customer_phone: e.target.value })}
                    placeholder="+91 98765 43210"
                    className="w-full text-xs bg-[#11100E] text-[#F8F4EE] placeholder-[#B9AD9D]/60 border border-[#3B3027] p-3 rounded-sm focus:outline-none focus:border-[#DCC7A1]"
                  />
                </div>
              </div>

              <div>
                <span className="text-[11px] text-[#B9AD9D] block mb-1">Special Design Notes or Structural Requirements</span>
                <textarea
                  rows={3}
                  value={formData.additional_notes}
                  onChange={(e) => setFormData({ ...formData, additional_notes: e.target.value })}
                  placeholder="Mention wall backing type, electrical conduit point, or custom patterns..."
                  className="w-full text-xs bg-[#11100E] text-[#F8F4EE] placeholder-[#B9AD9D]/60 border border-[#3B3027] p-3 rounded-sm focus:outline-none focus:border-[#DCC7A1]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-4 bg-[#DCC7A1] text-[#11100E] text-xs uppercase tracking-widest font-semibold hover:bg-[#E7D5B5] transition-colors rounded-sm disabled:opacity-50 shadow-xl"
            >
              {submitting ? 'Submitting Specifications...' : 'Submit Custom Project Enquiry'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
