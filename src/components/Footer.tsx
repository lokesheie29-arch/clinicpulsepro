import { Mail, Phone, MapPin } from 'lucide-react';
import { LegalTab } from './LegalModal';
import { Logo } from './Logo';

interface FooterProps {
  onOpenLegal?: (tab: LegalTab) => void;
}

export const Footer = ({ onOpenLegal }: FooterProps) => {
  return (
    <footer className="print:hidden bg-navy-900 text-slate-300 py-12 border-t border-navy-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="col-span-1 md:col-span-1">
            <div className="mb-4">
              <Logo size="md" variant="light" />
            </div>
            <p className="text-sm text-slate-400">
              Smart Clinic ERP, FEFO Pharmacy & 1-Click WhatsApp Billing built for modern Indian clinics.
            </p>
          </div>
          
          <div>
            <h3 className="font-semibold text-white mb-4">Product</h3>
            <ul className="space-y-2 text-sm">
              <li><a href="#features" className="hover:text-teal-400 transition-colors">Features</a></li>
              <li><a href="#demo" className="hover:text-teal-400 transition-colors">Interactive Demo</a></li>
              <li><a href="#pricing" className="hover:text-teal-400 transition-colors">Pricing</a></li>
              <li><a href="#faq" className="hover:text-teal-400 transition-colors">FAQ</a></li>
            </ul>
          </div>
          
          <div>
            <h3 className="font-semibold text-white mb-4">Legal & Compliance</h3>
            <ul className="space-y-2 text-sm">
              <li>
                <button
                  type="button"
                  onClick={() => onOpenLegal ? onOpenLegal('privacy') : (window.location.hash = '#privacy')}
                  className="hover:text-teal-400 transition-colors text-left"
                >
                  Privacy Policy
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenLegal ? onOpenLegal('terms') : (window.location.hash = '#terms')}
                  className="hover:text-teal-400 transition-colors text-left"
                >
                  Terms of Service
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenLegal ? onOpenLegal('gst') : (window.location.hash = '#gst')}
                  className="hover:text-teal-400 transition-colors text-left"
                >
                  GST Compliance
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenLegal ? onOpenLegal('drug-license') : (window.location.hash = '#drug-license')}
                  className="hover:text-teal-400 transition-colors text-left"
                >
                  Drug License Guide
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenLegal ? onOpenLegal('refund') : (window.location.hash = '#refund')}
                  className="hover:text-teal-400 transition-colors text-left"
                >
                  Refund & Cancellation
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenLegal ? onOpenLegal('contact') : (window.location.hash = '#contact')}
                  className="hover:text-teal-400 transition-colors text-left"
                >
                  Grievance Officer
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-semibold text-white mb-4">Contact Us</h3>
            <ul className="space-y-3 text-sm">
              <li className="flex items-start space-x-3">
                <MapPin className="h-5 w-5 text-teal-400 shrink-0" />
                <span>No.29, Kamarajar Street, Pallavan Nagar, TNHB, Kancheepuram, Tamil Nadu. 631501</span>
              </li>
              <li className="flex items-center space-x-3">
                <Mail className="h-5 w-5 text-teal-400 shrink-0" />
                <a href="mailto:lokesheie29@gmail.com" className="hover:text-white transition-colors">lokesheie29@gmail.com</a>
              </li>
              <li className="flex items-center space-x-3">
                <Phone className="h-5 w-5 text-teal-400 shrink-0" />
                <a href="https://wa.me/917200124136" target="_blank" rel="noreferrer" className="hover:text-white transition-colors">+91 7200124136 (WhatsApp)</a>
              </li>
            </ul>
          </div>
        </div>
        
        <div className="border-t border-navy-800 mt-12 pt-8 text-center text-sm text-slate-500">
          <p>&copy; {new Date().getFullYear()} ClinicPulse Pro. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
};
