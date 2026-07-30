"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { 
  LayoutDashboard, 
  Store, 
  Globe2, 
  Users, 
  FileCheck, 
  Bot, 
  BookOpen, 
  Zap,
  Layers,
  Sparkles
} from "lucide-react";

export function Sidebar() {
  const pathname = usePathname();

  const navItems = [
    { name: "Overview OS", href: "/dashboard", icon: LayoutDashboard },
    { name: "Discovery Marketplace", href: "/dashboard/marketplace", icon: Store },
    { name: "Merchant Directory", href: "/dashboard/merchants", icon: Users },
    { name: "Supported Networks", href: "/dashboard/networks", icon: Globe2 },
    { name: "Receipt Inspector", href: "/dashboard/receipts", icon: FileCheck },
    { name: "AI Commerce Assistant", href: "/dashboard/assistant", icon: Bot, badge: "AI" },
    { name: "Developer Docs", href: "/dashboard/docs", icon: BookOpen },
  ];

  return (
    <aside className="w-64 border-r border-slate-200 bg-white flex flex-col justify-between h-screen fixed left-0 top-0 z-40 shadow-xs">
      <div>
        {/* Brand Header */}
        <div className="p-6 border-b border-slate-100 flex items-center justify-between">
          <Link href="/dashboard" className="flex items-center gap-3 group">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 to-blue-600 flex items-center justify-center shadow-md shadow-indigo-500/20 group-hover:scale-105 transition-transform">
              <Zap className="w-5 h-5 text-white fill-current" />
            </div>
            <div>
              <h1 className="font-bold text-base text-slate-900 tracking-tight flex items-center gap-1.5">
                XMesh <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-600 font-semibold border border-indigo-200">v1.0</span>
              </h1>
              <p className="text-[11px] text-slate-500 font-medium">x402 Commerce Hub</p>
            </div>
          </Link>
        </div>

        {/* Navigation List */}
        <nav className="p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href));

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                  isActive
                    ? "bg-indigo-50 text-indigo-600 border border-indigo-100 shadow-2xs"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                }`}
              >
                <div className="flex items-center gap-3">
                  <Icon className={`w-4 h-4 ${isActive ? "text-indigo-600" : "text-slate-400"}`} />
                  <span>{item.name}</span>
                </div>
                {item.badge && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-indigo-100 text-indigo-700 font-bold">
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Footer Info */}
      <div className="p-4 border-t border-slate-100">
        <div className="saas-card p-3 rounded-xl border border-slate-200 bg-slate-50/50 text-xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-slate-500 font-medium text-[11px]">Algorand Facilitator</span>
            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
          </div>
          <p className="text-slate-900 font-bold text-[11px]">ONLINE / 42.5ms</p>
          <div className="pt-1.5 border-t border-slate-200/60 text-[10px] text-slate-500 flex justify-between">
            <span>Settlement: 99.94%</span>
            <span>Assets: USDC</span>
          </div>
        </div>
      </div>
    </aside>
  );
}
