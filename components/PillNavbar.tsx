"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, useScroll, useTransform } from "framer-motion";
import { 
  Zap, 
  LayoutDashboard, 
  Store, 
  Users, 
  Globe2, 
  FileCheck, 
  Bot,
  BookOpen,
  ArrowUpRight,
  ShieldCheck
} from "lucide-react";

export function PillNavbar() {
  const pathname = usePathname();
  const { scrollY } = useScroll();

  // Scroll animations: subtle scale shift and shadow elevation
  const navScale = useTransform(scrollY, [0, 120], [1, 0.98]);
  const navShadow = useTransform(
    scrollY,
    [0, 120],
    [
      "0px 8px 30px rgba(0, 0, 0, 0.05)",
      "0px 14px 40px rgba(0, 0, 0, 0.10)"
    ]
  );

  const [hoveredTab, setHoveredTab] = useState<string | null>(null);

  const navItems = [
    { name: "Overview", href: "/dashboard", icon: LayoutDashboard },
    { name: "Agent", href: "/dashboard/agent", icon: Bot, badge: "AUTO" },
    { name: "Live x402", href: "/dashboard/x402", icon: Zap, badge: "LIVE" },
    { name: "Marketplace", href: "/dashboard/marketplace", icon: Store },
    { name: "Merchants", href: "/dashboard/merchants", icon: Users },
    { name: "Networks", href: "/dashboard/networks", icon: Globe2 },
    { name: "Security", href: "/dashboard/security", icon: ShieldCheck },
    { name: "Receipts", href: "/dashboard/receipts", icon: FileCheck },
    { name: "AI Assistant", href: "/dashboard/assistant", icon: Bot, badge: "AI" },
    { name: "Docs", href: "/dashboard/docs", icon: BookOpen },
  ];

  return (
    <motion.nav
      initial={{ opacity: 0, y: -20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      style={{
        scale: navScale,
        boxShadow: navShadow,
      }}
      className="fixed top-4 left-1/2 -translate-x-1/2 z-50 h-14 max-w-[calc(100vw-1.5rem)] bg-white/80 backdrop-blur-xl border border-white/90 rounded-full px-3 flex items-center justify-between pointer-events-auto shadow-md"
    >
      {/* Brand Logo */}
      <Link href="/dashboard" className="flex items-center gap-2 pl-2 pr-1 group shrink-0">
        <motion.div
          whileHover={{ scale: 1.08, rotate: 6 }}
          whileTap={{ scale: 0.94 }}
          className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-600 via-blue-600 to-cyan-600 flex items-center justify-center shadow-sm shadow-indigo-500/30"
        >
          <Zap className="w-4 h-4 text-white fill-current" />
        </motion.div>
        <span className="font-bold text-sm text-slate-900 tracking-tight flex items-center gap-1.5 whitespace-nowrap">
          XMesh <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-indigo-50 text-indigo-600 font-extrabold border border-indigo-200">x402</span>
        </span>
      </Link>

      {/* Navigation Items with Rock-Solid Height & Morphing Active Capsule */}
      <div 
        onMouseLeave={() => setHoveredTab(null)}
        className="flex items-center gap-0.5 relative bg-slate-100/70 p-1 rounded-full border border-slate-200/60 h-10 overflow-x-auto no-scrollbar"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href));
          const isHovered = hoveredTab === item.href;

          return (
            <Link
              key={item.href}
              href={item.href}
              onMouseEnter={() => setHoveredTab(item.href)}
              className="relative px-3.5 h-8 rounded-full text-xs font-semibold flex items-center gap-1.5 group select-none whitespace-nowrap shrink-0 transition-colors"
            >
              {/* Morphing Liquid Capsule Pill for Active Item */}
              {isActive && (
                <motion.div
                  layoutId="activeTabCapsule"
                  transition={{
                    type: "spring",
                    stiffness: 420,
                    damping: 30,
                    mass: 0.7
                  }}
                  className="absolute inset-0 bg-white rounded-full shadow-sm shadow-slate-200/80 border border-slate-200/90 z-0"
                />
              )}

              {/* Hover Preview Capsule for non-active item */}
              {!isActive && isHovered && (
                <motion.div
                  layoutId="hoverTabCapsule"
                  transition={{ duration: 0.15 }}
                  className="absolute inset-0 bg-slate-200/50 rounded-full z-0"
                />
              )}

              {/* Content Label */}
              <span className="relative z-10 flex items-center gap-1.5 whitespace-nowrap">
                <Icon
                  className={`w-3.5 h-3.5 transition-colors duration-200 ${
                    isActive ? "text-indigo-600" : "text-slate-400 group-hover:text-slate-700"
                  }`}
                />
                <span className={`whitespace-nowrap transition-colors duration-200 ${
                  isActive ? "text-slate-900 font-bold" : "text-slate-600 group-hover:text-slate-900"
                }`}>
                  {item.name}
                </span>
                {item.badge && (
                  <span className={`text-[9px] px-1.5 py-0.2 rounded-full font-extrabold whitespace-nowrap ${
                    isActive ? "bg-indigo-100 text-indigo-700" : "bg-slate-200 text-slate-600"
                  }`}>
                    {item.badge}
                  </span>
                )}
              </span>
            </Link>
          );
        })}
      </div>

      {/* Right Action Button */}
      <div className="flex items-center gap-2 pl-2 pr-1 shrink-0">
        <motion.div whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.96 }}>
          <Link
            href="/dashboard/marketplace"
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm shadow-indigo-500/20 transition-all whitespace-nowrap"
          >
            <span>Explore Bazaar</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </motion.div>
      </div>
    </motion.nav>
  );
}
