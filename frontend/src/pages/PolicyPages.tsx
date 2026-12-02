import React from 'react';
import { ShieldCheck, Mail, MapPin, Clock, FileCheck, Scale, Truck, RotateCcw } from 'lucide-react';

export const FAQPage: React.FC = () => (
  <div className="bg-[#11100E] text-[#F8F4EE] min-h-screen py-16">
    <div className="max-w-4xl mx-auto px-4 space-y-8">
      <div>
        <span className="text-[11px] uppercase tracking-[0.25em] text-[#DCC7A1] font-semibold block mb-2">Help & Assistance</span>
        <h1 className="font-serif text-3xl sm:text-4xl text-[#F8F4EE]">Frequently Asked Questions</h1>
      </div>

      <div className="space-y-6 text-xs text-[#B9AD9D] leading-relaxed">
        <div className="bg-[#1C1916] p-6 border border-[#3B3027] rounded-sm space-y-2">
          <h3 className="font-serif text-base font-semibold text-[#DCC7A1]">How does custom architectural quoting work?</h3>
          <p>Submit dimensions, material choices, finish preferences, and blueprints on our Custom Quote page. Our Ahmedabad engineering team reviews the specifications and prepares an itemized formal quotation within 4 business hours.</p>
        </div>

        <div className="bg-[#1C1916] p-6 border border-[#3B3027] rounded-sm space-y-2">
          <h3 className="font-serif text-base font-semibold text-[#DCC7A1]">How are delicate mirrors packed for transit across India?</h3>
          <p>Every mirror is secured in a custom-built pine timber crate with dense EPE shock absorbers, moisture barriers, and impact corners to ensure safe transit to all destinations across India.</p>
        </div>

        <div className="bg-[#1C1916] p-6 border border-[#3B3027] rounded-sm space-y-2">
          <h3 className="font-serif text-base font-semibold text-[#DCC7A1]">What payment methods are supported?</h3>
          <p>We support Cash on Delivery (COD) for eligible standard catalog items as well as Direct Bank Transfer (NEFT/RTGS) for customized architectural projects. All client communications and orders are processed with 256-bit TLS encryption.</p>
        </div>

        <div className="bg-[#1C1916] p-6 border border-[#3B3027] rounded-sm space-y-2">
          <h3 className="font-serif text-base font-semibold text-[#DCC7A1]">How do I exercise my data privacy rights?</h3>
          <p>Under India's Digital Personal Data Protection Act, 2023, you can view, update, or request erasure of your personal data at any time from your Client Dashboard or by contacting our statutory Grievance Officer.</p>
        </div>
      </div>
    </div>
  </div>
);

export const ShippingPolicyPage: React.FC = () => (
  <div className="bg-[#11100E] text-[#F8F4EE] min-h-screen py-16">
    <div className="max-w-4xl mx-auto px-4 space-y-8">
      <div>
        <span className="text-[11px] uppercase tracking-[0.25em] text-[#DCC7A1] font-semibold block mb-2">Logistics & Handling</span>
        <h1 className="font-serif text-3xl sm:text-4xl text-[#F8F4EE]">Shipping & Logistics Policy</h1>
      </div>

      <div className="bg-[#1C1916] p-8 border border-[#3B3027] rounded-sm space-y-6 text-xs text-[#B9AD9D] leading-relaxed">
        <section className="space-y-2">
          <h2 className="font-serif text-lg text-[#F8F4EE] flex items-center gap-2">
            <Truck className="w-5 h-5 text-[#DCC7A1]" />
            1. Nationwide Delivery Scope
          </h2>
          <p>Jyoti Engineering fulfills deliveries across India. Standard catalog items are prepared and dispatched within 3-5 business days from our Ahmedabad manufacturing facility.</p>
        </section>

        <section className="space-y-2">
          <h2 className="font-serif text-lg text-[#F8F4EE]">2. Bespoke & Architectural Lead Times</h2>
          <p>Custom-fabricated pieces, CNC partition screens, and custom door handles require a precision manufacturing lead time of 7 to 14 business days, depending on engineering complexity and finishing approvals.</p>
        </section>

        <section className="space-y-2">
          <h2 className="font-serif text-lg text-[#F8F4EE]">3. Reinforced Packaging Standards</h2>
          <p>All mirror glass and precision metal components are encased in structural timber crates with anti-shatter film and high-density foam buffers. Carriers require outer crate inspection upon delivery.</p>
        </section>

        <section className="space-y-2">
          <h2 className="font-serif text-lg text-[#F8F4EE]">4. Shipping Charges & Free Delivery Threshold</h2>
          <p>Orders valued at ₹15,000 and above qualify for complimentary standard shipping across India. Orders below this threshold incur a standardized ₹750 logistics and wooden crating charge.</p>
        </section>
      </div>
    </div>
  </div>
);

export const ReturnPolicyPage: React.FC = () => (
  <div className="bg-[#11100E] text-[#F8F4EE] min-h-screen py-16">
    <div className="max-w-4xl mx-auto px-4 space-y-8">
      <div>
        <span className="text-[11px] uppercase tracking-[0.25em] text-[#DCC7A1] font-semibold block mb-2">Assurance & Replacement</span>
        <h1 className="font-serif text-3xl sm:text-4xl text-[#F8F4EE]">Inspection & Return Policy</h1>
      </div>

      <div className="bg-[#1C1916] p-8 border border-[#3B3027] rounded-sm space-y-6 text-xs text-[#B9AD9D] leading-relaxed">
        <section className="space-y-2">
          <h2 className="font-serif text-lg text-[#F8F4EE] flex items-center gap-2">
            <RotateCcw className="w-5 h-5 text-[#DCC7A1]" />
            1. Mandatory Transit Inspection
          </h2>
          <p>Upon crate delivery, the recipient or site supervisor must inspect the exterior timber packing. In the rare event of transit damage or glass fracture, record unboxing photographs and notify our concierge within 48 hours for immediate expedited replacement.</p>
        </section>

        <section className="space-y-2">
          <h2 className="font-serif text-lg text-[#F8F4EE]">2. Bespoke & Custom Orders</h2>
          <p>Because custom mirrors and CNC partition walls are manufactured to client-specified architectural measurements and finishes, bespoke orders are non-returnable once fabrication begins, unless verified manufacturing defects or dimensional discrepancies from approved CAD drawings are identified.</p>
        </section>

        <section className="space-y-2">
          <h2 className="font-serif text-lg text-[#F8F4EE]">3. Refund & Replacement Protocol</h2>
          <p>Approved refunds are transferred via direct NEFT/RTGS to the customer's verified bank account within 5-7 business working days.</p>
        </section>
      </div>
    </div>
  </div>
);

export const PrivacyPolicyPage: React.FC = () => (
  <div className="bg-[#11100E] text-[#F8F4EE] min-h-screen py-16">
    <div className="max-w-4xl mx-auto px-4 space-y-8">
      <div>
        <span className="text-[11px] uppercase tracking-[0.25em] text-[#DCC7A1] font-semibold block mb-2">Regulatory Compliance</span>
        <h1 className="font-serif text-3xl sm:text-4xl text-[#F8F4EE]">Privacy Policy & Data Protection</h1>
        <p className="text-xs text-[#B9AD9D] mt-2">Compliance with the Digital Personal Data Protection Act, 2023 (DPDP Act) & Information Technology Act, 2000</p>
      </div>

      <div className="bg-[#1C1916] p-8 border border-[#3B3027] rounded-sm space-y-6 text-xs text-[#B9AD9D] leading-relaxed">
        <section className="space-y-2">
          <h2 className="font-serif text-lg text-[#F8F4EE] flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#DCC7A1]" />
            1. Data Fiduciary Commitment
          </h2>
          <p>Jyoti Engineering ("Company", "we", "us", "our"), based in Ahmedabad, Gujarat, operates as a Data Fiduciary under the Digital Personal Data Protection Act, 2023. We are dedicated to maintaining the confidentiality, integrity, and security of our clients' personal data and architectural intellectual property.</p>
        </section>

        <section className="space-y-2">
          <h2 className="font-serif text-lg text-[#F8F4EE]">2. Personal Data We Collect</h2>
          <p>We only collect data strictly necessary to provide architectural manufacturing, quotation estimation, order delivery, and statutory invoicing:</p>
          <ul className="list-disc pl-5 space-y-1 text-[#F8F4EE]">
            <li><strong>Identity & Contact:</strong> Full name, verified email address, phone number.</li>
            <li><strong>Delivery & Tax Data:</strong> Shipping street address, city, state, postal code, and GSTIN (if claiming input tax credit).</li>
            <li><strong>Project Documents:</strong> Architectural blueprints, DXF/DWG/PDF CAD files uploaded for quotation estimation.</li>
            <li><strong>Technical Identifiers:</strong> IP address for brute-force rate-limiting, session cookies for authentication.</li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="font-serif text-lg text-[#F8F4EE]">3. Purpose of Processing & Legal Basis</h2>
          <p>Personal data is processed solely for lawful purposes: authenticating client accounts, generating formal custom quotations, fabricating precision orders, fulfilling shipments across India, and issuing compliant GST tax invoices.</p>
        </section>

        <section className="space-y-2">
          <h2 className="font-serif text-lg text-[#F8F4EE]">4. Data Protection & Technical Safeguards</h2>
          <p>We deploy defense-in-depth security controls:</p>
          <ul className="list-disc pl-5 space-y-1 text-[#F8F4EE]">
            <li>256-bit TLS encryption in transit across all web endpoints.</li>
            <li>Strict Content Security Policy (CSP), HTTP Strict Transport Security (HSTS), and Permissions-Policy headers.</li>
            <li>Salted, cryptographically hashed passwords using PBKDF2/Argon2.</li>
            <li>HttpOnly, SameSite secure session cookies preventing cross-site scripting (XSS) token exfiltration.</li>
            <li>Encrypted communications and strict access controls without server-side storage of customer financial instruments.</li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="font-serif text-lg text-[#F8F4EE]">5. Data Principal Rights (DPDP Act, 2023)</h2>
          <p>Under Sections 11, 12, and 13 of the DPDP Act 2023, you hold the following rights:</p>
          <ul className="list-disc pl-5 space-y-1 text-[#F8F4EE]">
            <li><strong>Right to Access:</strong> View a summary of your personal data processed by us via your Client Dashboard.</li>
            <li><strong>Right to Correction & Updating:</strong> Correct or update inaccurate contact or billing information.</li>
            <li><strong>Right to Erasure:</strong> Request deletion and anonymization of your personal data when no longer required for statutory purposes.</li>
            <li><strong>Right of Grievance Redressal:</strong> Submit grievances regarding data processing directly to our Grievance Officer.</li>
            <li><strong>Right to Nominate:</strong> Nominate an individual to exercise your data rights in the event of death or incapacity.</li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="font-serif text-lg text-[#F8F4EE]">6. Statutory Data Retention Schedule</h2>
          <p>Personal data is retained only as long as necessary. Transaction records, tax invoices, and order numbers are retained for a minimum of 72 months to satisfy Section 36 of the Central Goods and Services Tax (CGST) Act, 2017. Upon account closure, personal contact identifiers are anonymized.</p>
        </section>

        {/* Grievance Redressal Section */}
        <section className="mt-8 p-6 bg-[#11100E] border border-[#3B3027] rounded-sm space-y-4">
          <div className="flex items-center gap-2 border-b border-[#3B3027] pb-3">
            <Scale className="w-5 h-5 text-[#DCC7A1]" />
            <h2 className="font-serif text-lg font-semibold text-[#DCC7A1]">
              7. Statutory Grievance Redressal Officer
            </h2>
          </div>
          <p className="text-xs text-[#B9AD9D]">
            In compliance with Rule 3(2) of the Information Technology (Intermediary Guidelines and Digital Media Ethics Code) Rules, 2021 and Section 13 of the DPDP Act, 2023, the details of the designated Grievance Officer are set forth below:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-[#F8F4EE]">
            <div className="space-y-1">
              <span className="text-[#B9AD9D] text-[11px] uppercase tracking-wider block">Officer Designation</span>
              <p className="font-semibold">Grievance Redressal & Data Protection Officer</p>
              <p className="text-[#B9AD9D]">Jyoti Engineering</p>
            </div>
            <div className="space-y-1">
              <span className="text-[#B9AD9D] text-[11px] uppercase tracking-wider block">Physical Office Address</span>
              <p className="flex items-start gap-1.5">
                <MapPin className="w-4 h-4 text-[#DCC7A1] shrink-0 mt-0.5" />
                <span>Ahmedabad, Gujarat, India</span>
              </p>
            </div>
            <div className="space-y-1">
              <span className="text-[#B9AD9D] text-[11px] uppercase tracking-wider block">Direct Email</span>
              <p className="flex items-center gap-1.5">
                <Mail className="w-4 h-4 text-[#DCC7A1] shrink-0" />
                <a href="mailto:grievance@jyotiengineering.example" className="text-[#DCC7A1] hover:underline">
                  grievance@jyotiengineering.example
                </a>
              </p>
            </div>
            <div className="space-y-1">
              <span className="text-[#B9AD9D] text-[11px] uppercase tracking-wider block">Resolution Timelines</span>
              <p className="flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-[#DCC7A1] shrink-0" />
                <span>Acknowledgment in 48 hrs • Redressal within 15 days</span>
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  </div>
);

export const TermsPage: React.FC = () => (
  <div className="bg-[#11100E] text-[#F8F4EE] min-h-screen py-16">
    <div className="max-w-4xl mx-auto px-4 space-y-8">
      <div>
        <span className="text-[11px] uppercase tracking-[0.25em] text-[#DCC7A1] font-semibold block mb-2">Legal Agreement</span>
        <h1 className="font-serif text-3xl sm:text-4xl text-[#F8F4EE]">Terms & Conditions of Service</h1>
      </div>

      <div className="bg-[#1C1916] p-8 border border-[#3B3027] rounded-sm space-y-6 text-xs text-[#B9AD9D] leading-relaxed">
        <section className="space-y-2">
          <h2 className="font-serif text-lg text-[#F8F4EE]">1. Commercial Scope & Binding Nature</h2>
          <p>These terms govern all commercial transactions, custom fabrication estimates, catalog purchases, and digital interactions with Jyoti Engineering, located in Ahmedabad, Gujarat, India. By accessing our services, submitting quote requests, or placing orders, you agree to be bound by these terms.</p>
        </section>

        <section className="space-y-2">
          <h2 className="font-serif text-lg text-[#F8F4EE]">2. Custom Architectural Quotations</h2>
          <p>Formal quotations issued by our engineering team are legally valid for 30 calendar days from the date of issuance. Pricing accounts for raw material specifications, finishes, applicable 18% Goods and Services Tax (GST), and crating charges as explicitly itemized.</p>
        </section>

        <section className="space-y-2">
          <h2 className="font-serif text-lg text-[#F8F4EE]">3. Payment & Gateway Integrity</h2>
          <p>Orders placed via Cash on Delivery (COD) are validated prior to dispatch. Any unauthorized attempt to alter order details or bypass verification will result in immediate order cancellation and account suspension.</p>
        </section>

        <section className="space-y-2">
          <h2 className="font-serif text-lg text-[#F8F4EE]">4. Intellectual Property</h2>
          <p>All product designs, photography, CNC partition CAD files, mirror frame engineering blueprints, and website content are the exclusive proprietary property of Jyoti Engineering. Unauthorized reproduction is strictly prohibited.</p>
        </section>

        <section className="space-y-2">
          <h2 className="font-serif text-lg text-[#F8F4EE]">5. Governing Law & Dispute Jurisdiction</h2>
          <p>These terms shall be governed by and construed in accordance with the laws of India. Any legal dispute, arbitration, or proceeding arising under or in connection with these terms shall be subject to the exclusive jurisdiction of the competent courts of Ahmedabad, Gujarat, India.</p>
        </section>
      </div>
    </div>
  </div>
);
