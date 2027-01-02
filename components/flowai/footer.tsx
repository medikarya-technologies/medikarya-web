"use client"

import { indiaDay } from "@/lib/date-time";
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { Twitter, Linkedin, Instagram, Mail, Phone, MapPin, Youtube } from "lucide-react"

import { useScrollAnimation } from "@/lib/scroll-animation"
import { cn } from "@/lib/utils"

export function Footer() {
  const { ref, isVisible } = useScrollAnimation()

  return (
    <footer
      ref={ref}
      className={cn(
        "bg-enc-console border-t border-enc-line-strong transition-all duration-1000 ease-out",
        isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
      )}
    >
      <div className="mx-auto max-w-6xl px-4 py-12">
        {/* On a phone the two link lists sit side by side; the company and the contact details take the full width. */}
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-4 lg:gap-8">
          {/* Company Info */}
          <div className="col-span-2 space-y-4 lg:col-span-1">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center">
                <img src="/medikarya.svg" width={40} height={40} alt="MediKarya Logo" className="h-full w-full object-contain" />
              </div>
              <span className="text-xl font-bold text-enc-ink">MediKarya</span>
            </div>
            <p className="text-sm text-enc-ink-2 max-w-xs">
              AI patient cases for MBBS students: work the patient up, see exactly where your reasoning broke, and practise what you missed.
            </p>
            <div className="flex space-x-4">
              <Button variant="ghost" size="icon" className="h-9 w-9 hover:bg-brand-50 hover:text-brand-400 transition-colors" asChild>
                <a href="https://x.com/Medikaryain" target="_blank" rel="noopener noreferrer" aria-label="Follow MediKarya on X (Twitter)">
                  <Twitter className="h-4 w-4" />
                </a>
              </Button>
              <Button variant="ghost" size="icon" className="h-9 w-9 hover:bg-brand-50 hover:text-brand-700 transition-colors" asChild>
                <a href="https://www.linkedin.com/company/medikarya" target="_blank" rel="noopener noreferrer" aria-label="Follow MediKarya on LinkedIn">
                  <Linkedin className="h-4 w-4" />
                </a>
              </Button>
              <Button variant="ghost" size="icon" className="h-9 w-9 hover:bg-pink-50 hover:text-pink-600 transition-colors" asChild>
                <a href="https://www.instagram.com/medikarya.in/" target="_blank" rel="noopener noreferrer" aria-label="Follow MediKarya on Instagram">
                  <Instagram className="h-4 w-4" />
                </a>
              </Button>
              <Button variant="ghost" size="icon" className="h-9 w-9 hover:bg-red-50 hover:text-red-600 transition-colors" asChild>
                <a href="https://www.youtube.com/channel/UCyH4fMcICK2ghsKZqM6wOBg" target="_blank" rel="noopener noreferrer" aria-label="Subscribe to MediKarya on YouTube">
                  <Youtube className="h-4 w-4" />
                </a>
              </Button>
            </div>
          </div>

          {/* Quick Links */}
          <div className="space-y-4">
            <h2 className="text-sm font-semibold text-enc-ink">Platform</h2>
            <ul className="space-y-2 text-sm">
              <li>
                <Link href="/about" className="text-enc-ink-2 hover:text-enc-ink transition-colors">
                  About
                </Link>
              </li>
              <li>
                <Link href="/features" className="text-enc-ink-2 hover:text-enc-ink transition-colors">
                  Features
                </Link>
              </li>
              <li>
                <Link href="/how-it-works" className="text-enc-ink-2 hover:text-enc-ink transition-colors">
                  How MediKarya works
                </Link>
              </li>
              <li>
                <Link href="/#pricing" className="text-enc-ink-2 hover:text-enc-ink transition-colors">
                  Pricing
                </Link>
              </li>
              <li>
                <Link href="/try" className="text-enc-ink-2 hover:text-enc-ink transition-colors">
                  Try a case, free
                </Link>
              </li>
              <li>
                <Link href="/contribute" className="text-enc-ink-2 hover:text-enc-ink transition-colors">
                  Write or review cases
                </Link>
              </li>
              <li>
                <Link href="/contributors" className="text-enc-ink-2 hover:text-enc-ink transition-colors">
                  Our contributors
                </Link>
              </li>
            </ul>
          </div>

          {/* Resources */}
          <div className="space-y-4">
            <h2 className="text-sm font-semibold text-enc-ink">Resources</h2>
            <ul className="space-y-2 text-sm">
              <li>
                <Link href="/blog" className="text-enc-ink-2 hover:text-enc-ink transition-colors">
                  Medical Blog
                </Link>
              </li>
              <li>
                <Link href="/case-studies" className="text-enc-ink-2 hover:text-enc-ink transition-colors">
                  Case Studies
                </Link>
              </li>
              <li>
                <Link href="/tutorials" className="text-enc-ink-2 hover:text-enc-ink transition-colors">
                  Tutorials
                </Link>
              </li>
              <li>
                <Link href="/colleges" className="text-enc-ink-2 hover:text-enc-ink transition-colors">
                  For colleges
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact */}
          <div className="col-span-2 space-y-4 lg:col-span-1">
            <h2 className="text-sm font-semibold text-enc-ink">Get in touch</h2>
            <div className="space-y-2">
              <a href="mailto:contact@medikarya.in" className="flex items-center gap-2 text-sm text-enc-ink-2 hover:text-enc-ink transition-colors">
                <Mail className="h-4 w-4" />
                <span>contact@medikarya.in</span>
              </a>
              <a href="tel:+918796502901" className="flex items-center gap-2 text-sm text-enc-ink-2 hover:text-enc-ink transition-colors">
                <Phone className="h-4 w-4" />
                <span>+91 8796502901</span>
              </a>
              <div className="flex items-center gap-2 text-sm text-enc-ink-2">
                <MapPin className="h-4 w-4" />
                <span>Delhi, NCR</span>
              </div>
            </div>
            <Link href="/contact" className="inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:text-brand-800 transition-colors">
              Send us a message →
            </Link>
            <Link href="/support" className="mt-2 flex items-center gap-1 text-sm font-medium text-brand-700 hover:text-brand-800 transition-colors">
              Help and support →
            </Link>
          </div>
        </div>

        <Separator className="my-8" />

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-sm text-enc-ink-2">
            © {indiaDay().slice(0, 4)} MediKarya. All rights reserved.
          </div>
          <div className="flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-enc-ink-2">
            <Link href="/privacy" className="hover:text-enc-ink transition-colors">
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:text-enc-ink transition-colors">
              Terms of Service
            </Link>
            <Link href="/refund-policy" className="hover:text-enc-ink transition-colors">
              Refunds &amp; Cancellation
            </Link>
            <Link href="/cookies" className="hover:text-enc-ink transition-colors">
              Cookie Policy
            </Link>
          </div>
        </div>
        <div className="mt-5 border-t border-enc-line pt-4 text-xs leading-relaxed text-enc-ink-3">
          MediKarya is operated by MEDIKARYA TECHNOLOGIES PRIVATE LIMITED (CIN U58202HR2026PTC146060), V-214, Second Floor, Gandhi Colony, Faridabad, Haryana 121001, India. Grievance Officer: Abhishek Singh, Founder · <a className="underline" href="mailto:abhishek@medikarya.in">abhishek@medikarya.in</a> · <a className="underline" href="tel:+919711638511">+91 97116 38511</a>. Customer support: <a className="underline" href="mailto:contact@medikarya.in">contact@medikarya.in</a> · +91 87965 02901. Privacy requests: <a className="underline" href="mailto:privacy@medikarya.in">privacy@medikarya.in</a>.
        </div>
      </div>
    </footer>
  )
}
