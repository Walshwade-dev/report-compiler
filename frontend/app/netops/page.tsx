"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Network,
  Play,
  Radar,
  RefreshCw,
  Search,
  Server,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Wifi,
  WifiOff,
  XCircle,
} from "lucide-react";
import Link from "next/link";

import ReportsLayout from "@/app/reports/layout";
import {
  allowNetopsDevice,
  approveNetopsDevice,
  disallowNetopsDevice,
  getLoggedInUser,
  getNetopsOverview,
  inspectNetopsDevice,
  rejectNetopsDevice,
  runNetopsConsoleCommand,
  runNetopsSecurityAudit,
  runNetopsTriage,
  scanNetopsNetwork,
  simulateNetopsTriage,
  triageNetopsDevice,
  updateNetopsDeviceVlan,
  type NetopsDevice,
  type NetopsOverviewResponse,
  type NetopsTriageReport,
} from "@/lib/api";

const ALLOWED_ROLES = new Set(["admin", "developer", "user"]);

const SCENARIOS = [
  { id: "HOST_MEMORY_EXHAUSTION", label: "Memory OOM (96%)" },
  { id: "HOST_DISK_EXHAUSTION", label: "Disk Full (95%)" },
  { id: "HOST_CPU_SATURATION", label: "CPU Storm (98%)" },
  { id: "LAYER2_ARP_UNRESOLVED", label: "L2 ARP Unresolved" },
  { id: "LAYER3_HOST_UNREACHABLE", label: "L3 Unreachable" },
  { id: "NETWORK_LATENCY_DEGRADATION", label: "High Latency / Loss" },
  { id: "APPLICATION_LAYER_FAULT", label: "App Layer Fault" },
];

const VLAN_OPTIONS = [
  { value: 20, label: "VLAN 20 · Computers" },
  { value: 30, label: "VLAN 30 · CCTV" },
  { value: 40, label: "VLAN 40 · Printers" },
  { value: 90, label: "VLAN 90 · Quarantine" },
];

export default function NetopsPage() {
  const [user, setUser] = useState<any>(null);
  const [authChecked, setAuthChecked] = useState(false);

  const [overview, setOverview] = useState<NetopsOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionBanner, setActionBanner] = useState("");

  const [activeTab, setActiveTab] = useState<"devices" | "triage" | "security" | "events">(
    "devices"
  );

  // Devices & scan state
  const [searchQuery, setSearchQuery] = useState("");
  const [scanNetworkInput, setScanNetworkInput] = useState("auto");
  const [scanning, setScanning] = useState(false);
  const [scanLines, setScanLines] = useState<string[]>([]);
  const [busyDeviceId, setBusyDeviceId] = useState<number | null>(null);
  const [inspectedReport, setInspectedReport] = useState<Record<string, any> | null>(null);

  // Triage state
  const [triageReports, setTriageReports] = useState<NetopsTriageReport[]>([]);
  const [selectedTriage, setSelectedTriage] = useState<NetopsTriageReport | null>(null);
  const [triageTitle, setTriageTitle] = useState("Connectivity & Host Health Triage");
  const [triageTargetIp, setTriageTargetIp] = useState("192.168.8.1");
  const [triageSeverity, setTriageSeverity] = useState("HIGH");
  const [triageDeviceId, setTriageDeviceId] = useState<string>("");
  const [runningTriage, setRunningTriage] = useState(false);
  const [simulatingId, setSimulatingId] = useState<string | null>(null);

  // Security & console state
  const [auditResult, setAuditResult] = useState<Record<string, any> | null>(null);
  const [auditing, setAuditing] = useState(false);
  const [consoleCmd, setConsoleCmd] = useState("help");
  const [consoleOutput, setConsoleOutput] = useState<string[]>([]);
  const [runningConsole, setRunningConsole] = useState(false);

  // Events filter
  const [eventFilter, setEventFilter] = useState("");

  const isAuthorized = Boolean(user && ALLOWED_ROLES.has(user.role));

  useEffect(() => {
    const logged = getLoggedInUser();
    setUser(logged);
    setAuthChecked(true);
  }, []);

  async function refreshOverview() {
    setLoading(true);
    setError("");
    try {
      const data = await getNetopsOverview();
      setOverview(data);
      const reports = data.triage_reports || [];
      setTriageReports(reports);
      if (reports.length > 0 && !selectedTriage) {
        setSelectedTriage(reports[0]);
      }
      if (data.network?.gateway_ip && triageTargetIp === "192.168.8.1") {
        setTriageTargetIp(data.network.gateway_ip);
      }
    } catch (err: any) {
      setError(err.message || "Failed to connect to NetOps bridge");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (authChecked && isAuthorized) {
      refreshOverview();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authChecked, isAuthorized]);

  const devices = overview?.devices || [];
  const filteredDevices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return devices;
    return devices.filter((d) =>
      [d.hostname, d.ip_address, d.mac_address, d.vendor, d.device_type]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(q))
    );
  }, [devices, searchQuery]);

  const events = overview?.events || [];
  const filteredEvents = useMemo(() => {
    const q = eventFilter.trim().toLowerCase();
    if (!q) return events;
    return events.filter(
      (ev) =>
        ev.event_type.toLowerCase().includes(q) || ev.message.toLowerCase().includes(q)
    );
  }, [events, eventFilter]);

  const kpis = useMemo(() => {
    const total = devices.length;
    const online = devices.filter((d) => d.status === "online").length;
    const approved = devices.filter((d) => d.approval_status === "approved").length;
    const quarantined = devices.filter(
      (d) => d.vlan_id === 90 || d.enforcement_status === "quarantined"
    ).length;
    const pending = devices.filter((d) => d.approval_status === "pending").length;
    return { total, online, approved, quarantined, pending };
  }, [devices]);

  async function handleScan(e: FormEvent) {
    e.preventDefault();
    setScanning(true);
    setError("");
    setActionBanner("");
    try {
      const res = await scanNetopsNetwork(scanNetworkInput.trim() || "auto");
      setScanLines(res.terminal_lines || []);
      setActionBanner(
        `Scan completed on ${res.network}: ${res.devices_discovered} discovered, ${res.devices_processed} processed.`
      );
      await refreshOverview();
    } catch (err: any) {
      setError(err.message || "Discovery scan failed");
    } finally {
      setScanning(false);
    }
  }

  async function handleDeviceAction(
    device: NetopsDevice,
    action: () => Promise<any>,
    label: string
  ) {
    setBusyDeviceId(device.id);
    setError("");
    setActionBanner("");
    try {
      const res = await action();
      if (label === "Inspect") {
        setInspectedReport(res);
      } else if (label === "Triage") {
        setTriageReports((prev) => [res, ...prev]);
        setSelectedTriage(res);
        setActiveTab("triage");
      }
      setActionBanner(
        `${label} completed for ${device.hostname || device.ip_address || device.mac_address}.`
      );
      await refreshOverview();
    } catch (err: any) {
      setError(err.message || `${label} failed`);
    } finally {
      setBusyDeviceId(null);
    }
  }

  async function handleRunLiveTriage(e: FormEvent) {
    e.preventDefault();
    setRunningTriage(true);
    setError("");
    try {
      const report = await runNetopsTriage({
        title: triageTitle.trim() || "On-demand Triage",
        target_ip: triageTargetIp.trim() || undefined,
        severity: triageSeverity,
        device_id: triageDeviceId ? Number(triageDeviceId) : undefined,
      });
      setTriageReports((prev) => [report, ...prev]);
      setSelectedTriage(report);
      setActionBanner(`OPS-201 Triage completed: ${report.root_cause_category}`);
    } catch (err: any) {
      setError(err.message || "Failed to run live triage");
    } finally {
      setRunningTriage(false);
    }
  }

  async function handleSimulateTriage(scenario: string) {
    setSimulatingId(scenario);
    setError("");
    try {
      const report = await simulateNetopsTriage(scenario, triageTargetIp.trim() || "192.168.8.50");
      setTriageReports((prev) => [report, ...prev]);
      setSelectedTriage(report);
      setActionBanner(`Simulated ${scenario}: ${report.root_cause_category}`);
    } catch (err: any) {
      setError(err.message || "Simulation failed");
    } finally {
      setSimulatingId(null);
    }
  }

  async function handleSecurityAudit() {
    setAuditing(true);
    setError("");
    try {
      const result = await runNetopsSecurityAudit();
      setAuditResult(result);
      setActionBanner("LAN security audit completed.");
    } catch (err: any) {
      setError(err.message || "Security audit failed");
    } finally {
      setAuditing(false);
    }
  }

  async function handleConsoleSubmit(cmdOverride?: string) {
    const command = (cmdOverride ?? consoleCmd).trim();
    if (!command) return;
    setRunningConsole(true);
    setError("");
    try {
      const res = await runNetopsConsoleCommand(command);
      const lines = res.lines || (res.output ? res.output.split("\n") : [JSON.stringify(res)]);
      setConsoleOutput((prev) => [...prev, `$ ${command}`, ...lines]);
    } catch (err: any) {
      setError(err.message || "Console command failed");
    } finally {
      setRunningConsole(false);
    }
  }

  if (!authChecked) {
    return (
      <ReportsLayout>
        <div className="flex min-h-[300px] items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-cyan-500 border-t-transparent" />
        </div>
      </ReportsLayout>
    );
  }

  if (!isAuthorized) {
    return (
      <ReportsLayout>
        <div className="mx-auto max-w-md rounded-xl border border-red-900/50 bg-red-950/20 p-6 text-center shadow-xl">
          <ShieldAlert className="mx-auto h-12 w-12 text-red-500" />
          <h2 className="mt-4 text-xl font-bold text-white">NetOps Access Restricted</h2>
          <p className="mt-2 text-sm text-slate-300">
            The merged NetOps console is available only to Administrators and Report Officers.
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex items-center justify-center rounded-lg bg-cyan-400 px-4 py-2 text-sm font-extrabold text-slate-950 hover:bg-cyan-300 transition"
          >
            Return to Dashboard
          </Link>
        </div>
      </ReportsLayout>
    );
  }

  return (
    <ReportsLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="rounded-xl border border-cyan-900/50 bg-[#0b2135]/85 p-6 shadow-xl">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/20 bg-cyan-500/10 px-3 py-1 text-xs font-bold text-cyan-200">
                <Network size={14} />
                NetOps Command Center
              </div>
              <h1 className="mt-3 text-2xl font-extrabold text-white">
                Network &amp; Endpoint Operations
              </h1>
              <p className="mt-1 text-sm text-slate-400">
                Unified NetOps bridge for device access control, OPS-201 triage, and LAN security audits.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div
                className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-bold ${
                  overview?.connected
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                    : "border-amber-500/30 bg-amber-500/10 text-amber-300"
                }`}
              >
                {overview?.connected ? <Wifi size={14} /> : <WifiOff size={14} />}
                {overview?.connected ? "NetOps Connected" : "NetOps Offline"}
              </div>

              <button
                type="button"
                onClick={refreshOverview}
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-800 px-3 py-1.5 text-xs font-bold text-cyan-200 hover:bg-cyan-500/10 disabled:opacity-50 transition"
              >
                <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
                Refresh
              </button>
            </div>
          </div>

          {overview?.network && (
            <div className="mt-4 flex flex-wrap gap-3 border-t border-cyan-900/40 pt-4 text-xs text-slate-300 font-mono">
              <span className="rounded bg-[#071827] px-2.5 py-1 border border-cyan-900/50">
                IFACE: <strong className="text-cyan-300">{overview.network.interface || "n/a"}</strong>
              </span>
              <span className="rounded bg-[#071827] px-2.5 py-1 border border-cyan-900/50">
                HOST IP: <strong className="text-cyan-300">{overview.network.local_ip || "n/a"}</strong>
              </span>
              <span className="rounded bg-[#071827] px-2.5 py-1 border border-cyan-900/50">
                GATEWAY: <strong className="text-cyan-300">{overview.network.gateway_ip || "n/a"}</strong>
              </span>
              <span className="rounded bg-[#071827] px-2.5 py-1 border border-cyan-900/50">
                SUBNET: <strong className="text-cyan-300">{overview.network.network || "n/a"}</strong>
              </span>
            </div>
          )}

          {/* Sub-navigation Tabs */}
          <div className="mt-6 flex flex-wrap border-b border-cyan-900/50">
            {(
              [
                { id: "devices", label: "Devices & Access Control" },
                { id: "triage", label: "OPS-201 Triage" },
                { id: "security", label: "Security Audit & Console" },
                { id: "events", label: "Events" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`pb-3 px-4 text-sm font-bold transition-all border-b-2 ${
                  activeTab === tab.id
                    ? "border-cyan-400 text-cyan-300"
                    : "border-transparent text-slate-400 hover:text-slate-200"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-red-900/60 bg-red-950/30 p-4 text-xs font-semibold text-red-300">
            {error}
          </div>
        )}

        {actionBanner && (
          <div className="rounded-xl border border-emerald-900/60 bg-emerald-950/25 p-4 text-xs font-semibold text-emerald-300">
            {actionBanner}
          </div>
        )}

        {/* Offline Banner */}
        {!loading && overview && !overview.connected && (
          <div className="rounded-xl border border-amber-500/30 bg-amber-950/20 p-6 text-sm text-amber-200 space-y-2">
            <div className="flex items-center gap-2 font-bold text-amber-300">
              <AlertTriangle size={18} />
              Upstream NetOps Service Unreachable
            </div>
            <p className="text-xs text-amber-100/80">
              Configured upstream URL: <span className="font-mono">{overview.netops_url}</span>
            </p>
            {overview.error && (
              <p className="font-mono text-xs text-amber-300/90">{overview.error}</p>
            )}
            <p className="text-xs text-slate-300 pt-1">
              Start the NetOps backend service (or configure <span className="font-mono">NETOPS_API_URL</span> on <span className="font-mono">report-app</span>) and click Refresh.
            </p>
          </div>
        )}

        {/* TAB 1: DEVICES & ACCESS CONTROL */}
        {activeTab === "devices" && overview?.connected && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              <div className="rounded-xl border border-cyan-900/40 bg-[#0b2135]/80 p-4">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Total Devices
                </span>
                <p className="mt-1 text-2xl font-extrabold text-white">{kpis.total}</p>
              </div>
              <div className="rounded-xl border border-emerald-900/40 bg-[#0b2135]/80 p-4">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Online
                </span>
                <p className="mt-1 text-2xl font-extrabold text-emerald-300">{kpis.online}</p>
              </div>
              <div className="rounded-xl border border-cyan-900/40 bg-[#0b2135]/80 p-4">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Approved
                </span>
                <p className="mt-1 text-2xl font-extrabold text-cyan-300">{kpis.approved}</p>
              </div>
              <div className="rounded-xl border border-rose-900/40 bg-[#0b2135]/80 p-4">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Quarantined
                </span>
                <p className="mt-1 text-2xl font-extrabold text-rose-300">{kpis.quarantined}</p>
              </div>
              <div className="rounded-xl border border-amber-900/40 bg-[#0b2135]/80 p-4">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Pending Approval
                </span>
                <p className="mt-1 text-2xl font-extrabold text-amber-300">{kpis.pending}</p>
              </div>
            </div>

            {/* Scan & Search Bar */}
            <div className="rounded-xl border border-cyan-900/50 bg-[#0b2135]/80 p-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter by hostname, IP, MAC, vendor..."
                  className="w-full rounded-lg border border-cyan-900 bg-[#071827] py-2 pl-9 pr-3 text-xs text-white outline-none focus:border-cyan-500"
                />
              </div>

              <form onSubmit={handleScan} className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={scanNetworkInput}
                  onChange={(e) => setScanNetworkInput(e.target.value)}
                  placeholder="auto or 192.168.8.0/24"
                  className="rounded-lg border border-cyan-900 bg-[#071827] px-3 py-2 font-mono text-xs text-white outline-none focus:border-cyan-500"
                />
                <button
                  type="submit"
                  disabled={scanning}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-400 px-4 py-2 text-xs font-extrabold text-slate-950 hover:bg-cyan-300 disabled:opacity-50 transition"
                >
                  <Radar size={14} className={scanning ? "animate-spin" : ""} />
                  {scanning ? "Scanning..." : "Run Network Scan"}
                </button>
              </form>
            </div>

            {scanLines.length > 0 && (
              <pre className="max-h-48 overflow-auto rounded-xl border border-cyan-900/50 bg-[#05111d] p-4 font-mono text-[11px] text-cyan-200">
                {scanLines.join("\n")}
              </pre>
            )}

            {/* Devices Table */}
            <div className="rounded-xl border border-cyan-900/50 bg-[#0b2135]/80 p-5 shadow-xl overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-300">
                <thead>
                  <tr className="border-b border-cyan-900/40 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    <th className="pb-3 pr-3">Device / Endpoint</th>
                    <th className="pb-3 pr-3">Type</th>
                    <th className="pb-3 pr-3">VLAN</th>
                    <th className="pb-3 pr-3">Approval &amp; Access</th>
                    <th className="pb-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cyan-950/50">
                  {filteredDevices.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-400">
                        No devices found. Run a network scan to discover endpoints.
                      </td>
                    </tr>
                  ) : (
                    filteredDevices.map((device) => {
                      const busy = busyDeviceId === device.id;
                      return (
                        <tr key={device.id} className="hover:bg-[#071827]/40 transition">
                          <td className="py-3 pr-3">
                            <div className="font-bold text-white">
                              {device.hostname || "Unknown Host"}
                            </div>
                            <div className="font-mono text-[11px] text-cyan-300">
                              {device.ip_address || "No IP"} · {device.mac_address}
                            </div>
                            {device.vendor && (
                              <div className="text-[11px] text-slate-400">{device.vendor}</div>
                            )}
                          </td>
                          <td className="py-3 pr-3 capitalize">{device.device_type || "unknown"}</td>
                          <td className="py-3 pr-3">
                            <select
                              value={device.vlan_id ?? 90}
                              disabled={busy}
                              onChange={(e) =>
                                handleDeviceAction(
                                  device,
                                  () => updateNetopsDeviceVlan(device.id, Number(e.target.value)),
                                  `VLAN ${e.target.value}`
                                )
                              }
                              className="rounded border border-cyan-900 bg-[#071827] px-2 py-1 text-xs text-white outline-none"
                            >
                              {VLAN_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-3 pr-3 space-y-1">
                            <div>
                              <span
                                className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                  device.approval_status === "approved"
                                    ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                                    : device.approval_status === "rejected"
                                    ? "bg-rose-500/15 text-rose-300 border border-rose-500/30"
                                    : "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                                }`}
                              >
                                {device.approval_status}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-400">
                              Access:{" "}
                              <strong
                                className={
                                  device.access_decision === "allowed"
                                    ? "text-emerald-300"
                                    : "text-rose-300"
                                }
                              >
                                {device.access_decision || device.enforcement_status}
                              </strong>
                            </div>
                          </td>
                          <td className="py-3 text-right">
                            <div className="flex flex-wrap justify-end gap-1.5">
                              {device.approval_status !== "approved" && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    handleDeviceAction(
                                      device,
                                      () => approveNetopsDevice(device.id),
                                      "Approve"
                                    )
                                  }
                                  className="inline-flex items-center gap-1 rounded bg-emerald-500/20 px-2 py-1 text-[11px] font-bold text-emerald-300 hover:bg-emerald-500/30 disabled:opacity-50"
                                >
                                  <CheckCircle2 size={12} /> Approve
                                </button>
                              )}
                              {device.approval_status !== "rejected" && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    handleDeviceAction(
                                      device,
                                      () => rejectNetopsDevice(device.id),
                                      "Reject"
                                    )
                                  }
                                  className="inline-flex items-center gap-1 rounded bg-rose-500/20 px-2 py-1 text-[11px] font-bold text-rose-300 hover:bg-rose-500/30 disabled:opacity-50"
                                >
                                  <XCircle size={12} /> Reject
                                </button>
                              )}
                              {device.access_decision !== "allowed" ? (
                                <button
                                  type="button"
                                  disabled={busy || device.approval_status !== "approved"}
                                  onClick={() =>
                                    handleDeviceAction(
                                      device,
                                      () => allowNetopsDevice(device.id),
                                      "Allow Internet"
                                    )
                                  }
                                  className="rounded bg-cyan-500/20 px-2 py-1 text-[11px] font-bold text-cyan-200 hover:bg-cyan-500/30 disabled:opacity-40"
                                >
                                  Allow
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    handleDeviceAction(
                                      device,
                                      () => disallowNetopsDevice(device.id),
                                      "Disallow Internet"
                                    )
                                  }
                                  className="rounded bg-amber-500/20 px-2 py-1 text-[11px] font-bold text-amber-300 hover:bg-amber-500/30 disabled:opacity-50"
                                >
                                  Block
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={busy || !device.ip_address}
                                onClick={() =>
                                  handleDeviceAction(
                                    device,
                                    () => inspectNetopsDevice(device.id),
                                    "Inspect"
                                  )
                                }
                                className="rounded border border-cyan-800 px-2 py-1 text-[11px] font-bold text-slate-200 hover:bg-cyan-500/10 disabled:opacity-40"
                              >
                                Inspect
                              </button>
                              <button
                                type="button"
                                disabled={busy || !device.ip_address}
                                onClick={() =>
                                  handleDeviceAction(
                                    device,
                                    () => triageNetopsDevice(device.id),
                                    "Triage"
                                  )
                                }
                                className="rounded border border-purple-700/60 bg-purple-500/10 px-2 py-1 text-[11px] font-bold text-purple-200 hover:bg-purple-500/20 disabled:opacity-40"
                              >
                                Triage
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {inspectedReport && (
              <div className="rounded-xl border border-cyan-800/60 bg-[#071827] p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-cyan-300 flex items-center gap-2">
                    <Server size={16} />
                    Exhaustive Host Inspection:{" "}
                    {inspectedReport.device?.ip_address || inspectedReport.ip_address}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setInspectedReport(null)}
                    className="text-xs text-slate-400 hover:text-white"
                  >
                    Dismiss
                  </button>
                </div>
                <pre className="max-h-72 overflow-auto rounded-lg bg-[#05111d] p-3 font-mono text-[11px] text-slate-300">
                  {JSON.stringify(inspectedReport, null, 2)}
                </pre>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: OPS-201 TRIAGE */}
        {activeTab === "triage" && overview?.connected && (
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <div className="space-y-5 xl:col-span-1">
              <div className="rounded-xl border border-cyan-900/50 bg-[#0b2135]/85 p-5 shadow-xl">
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <Cpu size={16} className="text-cyan-400" />
                  Run Live OPS-201 Triage
                </h2>
                <form onSubmit={handleRunLiveTriage} className="mt-4 space-y-3">
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-slate-400">
                      Pick Tracked Device (Optional)
                    </label>
                    <select
                      value={triageDeviceId}
                      onChange={(e) => {
                        const val = e.target.value;
                        setTriageDeviceId(val);
                        const match = devices.find((d) => String(d.id) === val);
                        if (match?.ip_address) {
                          setTriageTargetIp(match.ip_address);
                          setTriageTitle(`Triage: ${match.hostname || match.ip_address}`);
                        }
                      }}
                      className="mt-1 w-full rounded-lg border border-cyan-900 bg-[#071827] px-3 py-2 text-xs text-white outline-none"
                    >
                      <option value="">Custom Target IP</option>
                      {devices
                        .filter((d) => d.ip_address)
                        .map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.hostname || d.ip_address} ({d.ip_address})
                          </option>
                        ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase text-slate-400">
                      Incident Title
                    </label>
                    <input
                      type="text"
                      required
                      value={triageTitle}
                      onChange={(e) => setTriageTitle(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-cyan-900 bg-[#071827] px-3 py-2 text-xs text-white outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-bold uppercase text-slate-400">
                        Target IP
                      </label>
                      <input
                        type="text"
                        value={triageTargetIp}
                        onChange={(e) => setTriageTargetIp(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-cyan-900 bg-[#071827] px-3 py-2 font-mono text-xs text-white outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase text-slate-400">
                        Severity
                      </label>
                      <select
                        value={triageSeverity}
                        onChange={(e) => setTriageSeverity(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-cyan-900 bg-[#071827] px-3 py-2 text-xs text-white outline-none"
                      >
                        <option value="LOW">LOW</option>
                        <option value="MEDIUM">MEDIUM</option>
                        <option value="HIGH">HIGH</option>
                        <option value="CRITICAL">CRITICAL</option>
                      </select>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={runningTriage}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-cyan-400 py-2 text-xs font-extrabold text-slate-950 hover:bg-cyan-300 disabled:opacity-50 transition"
                  >
                    <Play size={14} />
                    {runningTriage ? "Running Elimination Tree..." : "Run Live Triage"}
                  </button>
                </form>
              </div>

              <div className="rounded-xl border border-cyan-900/50 bg-[#0b2135]/85 p-5 shadow-xl">
                <h3 className="text-sm font-bold text-white mb-3">
                  Simulate Failure Modes (7 Drills)
                </h3>
                <div className="flex flex-wrap gap-2">
                  {SCENARIOS.map((sc) => (
                    <button
                      key={sc.id}
                      type="button"
                      disabled={simulatingId !== null}
                      onClick={() => handleSimulateTriage(sc.id)}
                      className="rounded-lg border border-cyan-800/60 bg-[#071827] px-2.5 py-1.5 text-[11px] font-semibold text-cyan-200 hover:border-cyan-400 disabled:opacity-50 transition"
                    >
                      {simulatingId === sc.id ? "Simulating..." : sc.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-5 xl:col-span-2">
              <div className="rounded-xl border border-cyan-900/50 bg-[#0b2135]/85 p-5 shadow-xl">
                <h2 className="text-base font-bold text-white mb-3">
                  Post-Mortem Reports ({triageReports.length})
                </h2>

                {triageReports.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    No triage reports recorded yet. Run a live triage or simulate a drill.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
                    <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
                      {triageReports.map((rep, idx) => {
                        const active = selectedTriage === rep;
                        return (
                          <button
                            key={rep.incident_id || rep.id || idx}
                            type="button"
                            onClick={() => setSelectedTriage(rep)}
                            className={`w-full rounded-lg border p-3 text-left transition ${
                              active
                                ? "border-cyan-400 bg-cyan-950/40"
                                : "border-cyan-900/40 bg-[#071827]/70 hover:border-cyan-700"
                            }`}
                          >
                            <p className="text-[10px] font-bold uppercase text-cyan-300">
                              {rep.root_cause_category}
                            </p>
                            <p className="mt-1 text-xs font-semibold text-white line-clamp-2">
                              {rep.title || rep.root_cause_summary}
                            </p>
                            <p className="mt-1 font-mono text-[10px] text-slate-400">
                              {rep.target_ip || "local"} {rep.simulated ? "· SIM" : ""}
                            </p>
                          </button>
                        );
                      })}
                    </div>

                    {selectedTriage && (
                      <div className="rounded-lg border border-cyan-900/50 bg-[#071827] p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-cyan-900/40 pb-2">
                          <span className="rounded bg-cyan-500/15 px-2 py-0.5 font-mono text-xs font-bold text-cyan-300">
                            {selectedTriage.root_cause_category}
                          </span>
                          {selectedTriage.confidence !== undefined && (
                            <span className="text-xs font-mono text-emerald-300">
                              Confidence: {Math.round(selectedTriage.confidence * 100)}%
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-200">{selectedTriage.root_cause_summary}</p>
                        {selectedTriage.impact && (
                          <p className="text-xs text-slate-400">
                            <strong className="text-slate-200">Impact:</strong> {selectedTriage.impact}
                          </p>
                        )}
                        {selectedTriage.evidence_chain && selectedTriage.evidence_chain.length > 0 && (
                          <div>
                            <p className="text-[11px] font-bold uppercase text-slate-400 mb-1">
                              Evidence Chain
                            </p>
                            <ul className="space-y-1 text-xs text-slate-300">
                              {selectedTriage.evidence_chain.map((step, i) => (
                                <li
                                  key={i}
                                  className="rounded border border-cyan-950 bg-[#0b2135]/60 px-2.5 py-1.5"
                                >
                                  <span className="font-mono text-cyan-300">{step.tool_name}</span>:{" "}
                                  {step.summary}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                        {selectedTriage.suggested_remediations &&
                          selectedTriage.suggested_remediations.length > 0 && (
                            <div>
                              <p className="text-[11px] font-bold uppercase text-slate-400 mb-1">
                                Suggested Remediations
                              </p>
                              <ul className="list-disc list-inside space-y-1 text-xs text-emerald-200/90">
                                {selectedTriage.suggested_remediations.map((rem, i) => (
                                  <li key={i}>{rem}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: SECURITY AUDIT & SYSADMIN CONSOLE */}
        {activeTab === "security" && overview?.connected && (
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <div className="rounded-xl border border-cyan-900/50 bg-[#0b2135]/85 p-5 shadow-xl space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <ShieldCheck size={16} className="text-emerald-400" />
                  LAN Intrusion Detection Audit
                </h2>
                <button
                  type="button"
                  disabled={auditing}
                  onClick={handleSecurityAudit}
                  className="rounded-lg bg-cyan-400 px-3 py-1.5 text-xs font-extrabold text-slate-950 hover:bg-cyan-300 disabled:opacity-50 transition"
                >
                  {auditing ? "Auditing..." : "Run Security Audit"}
                </button>
              </div>

              {auditResult ? (
                <div className="space-y-3">
                  {Array.isArray(auditResult.alerts) && auditResult.alerts.length > 0 && (
                    <div className="space-y-1.5">
                      {auditResult.alerts.map((a: any, i: number) => (
                        <div
                          key={i}
                          className="rounded-lg border border-rose-500/30 bg-rose-950/25 p-2.5 text-xs text-rose-200"
                        >
                          <strong>[{a.severity || "HIGH"}]</strong> {a.message}
                        </div>
                      ))}
                    </div>
                  )}
                  <pre className="max-h-80 overflow-auto rounded-lg bg-[#05111d] p-3 font-mono text-[11px] text-cyan-200">
                    {(auditResult.terminal_lines || [JSON.stringify(auditResult, null, 2)]).join(
                      "\n"
                    )}
                  </pre>
                </div>
              ) : (
                <p className="text-xs text-slate-400">
                  Run an IDS audit to inspect ARP tables, gateway MAC integrity, and open host ports.
                </p>
              )}
            </div>

            <div className="rounded-xl border border-cyan-900/50 bg-[#0b2135]/85 p-5 shadow-xl space-y-4">
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <Terminal size={16} className="text-cyan-400" />
                Sysadmin Diagnostic Console
              </h2>

              <div className="flex flex-wrap gap-1.5">
                {["help", "arp", "route", "ports"].map((cmd) => (
                  <button
                    key={cmd}
                    type="button"
                    onClick={() => {
                      setConsoleCmd(cmd);
                      handleConsoleSubmit(cmd);
                    }}
                    className="rounded border border-cyan-800/60 bg-[#071827] px-2.5 py-1 font-mono text-[11px] text-cyan-300 hover:border-cyan-400"
                  >
                    {cmd}
                  </button>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleConsoleSubmit();
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={consoleCmd}
                  onChange={(e) => setConsoleCmd(e.target.value)}
                  placeholder="arp, route, ports, ping <ip>, help"
                  className="flex-1 rounded-lg border border-cyan-900 bg-[#071827] px-3 py-2 font-mono text-xs text-white outline-none focus:border-cyan-500"
                />
                <button
                  type="submit"
                  disabled={runningConsole}
                  className="rounded-lg bg-cyan-400 px-4 py-2 text-xs font-extrabold text-slate-950 hover:bg-cyan-300 disabled:opacity-50"
                >
                  {runningConsole ? "Running..." : "Execute"}
                </button>
              </form>

              <pre className="h-64 overflow-auto rounded-lg border border-cyan-900/50 bg-[#05111d] p-3 font-mono text-[11px] text-slate-200">
                {consoleOutput.length > 0
                  ? consoleOutput.join("\n")
                  : "Ready. Run a command (e.g. help, arp, route, ports)."}
              </pre>
            </div>
          </div>
        )}

        {/* TAB 4: EVENTS */}
        {activeTab === "events" && overview?.connected && (
          <div className="rounded-xl border border-cyan-900/50 bg-[#0b2135]/85 p-5 shadow-xl space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <Activity size={16} className="text-cyan-400" />
                Recent NetOps Events ({filteredEvents.length})
              </h2>
              <input
                type="text"
                value={eventFilter}
                onChange={(e) => setEventFilter(e.target.value)}
                placeholder="Filter events..."
                className="rounded-lg border border-cyan-900 bg-[#071827] px-3 py-1.5 text-xs text-white outline-none focus:border-cyan-500"
              />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-300">
                <thead>
                  <tr className="border-b border-cyan-900/40 text-[11px] font-bold uppercase text-slate-400">
                    <th className="pb-2 pr-3">Type</th>
                    <th className="pb-2 pr-3">Message</th>
                    <th className="pb-2 pr-3">Device</th>
                    <th className="pb-2">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cyan-950/50">
                  {filteredEvents.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-6 text-center text-slate-400">
                        No events matching filter.
                      </td>
                    </tr>
                  ) : (
                    filteredEvents.map((ev) => (
                      <tr key={ev.id}>
                        <td className="py-2.5 pr-3 font-mono text-[11px] text-cyan-300">
                          {ev.event_type}
                        </td>
                        <td className="py-2.5 pr-3">{ev.message}</td>
                        <td className="py-2.5 pr-3 font-mono text-[11px]">
                          {ev.device_id ?? "—"}
                        </td>
                        <td className="py-2.5 font-mono text-[11px] text-slate-400">
                          {ev.created_at}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </ReportsLayout>
  );
}
