"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import ReportsLayout from "../reports/layout";
import {
  ClipboardCheck,
  CheckCircle2,
  FileText,
  Printer,
  Download,
  ShieldCheck,
  Calendar,
  Clock,
  User,
  Wrench,
  Package,
  Plus,
  RotateCcw,
  Sparkles,
  Scale,
  Check,
  AlertCircle
} from "lucide-react";
import {
  getMobileChecklistEntries,
  saveMobileChecklistEntry,
  approveMobileChecklistEntry,
  getEquipmentIssues,
  createEquipmentIssue,
  updateEquipmentIssueStatus,
  getDeliveryNotes,
  createDeliveryNote,
  generateMobileChecklistDocx,
  getLoggedInUser
} from "@/lib/api";

export interface MobileChecklistItem {
  id: number;
  name: string;
  qty: string;
  checked: boolean;
  comments: string;
  subItem?: {
    name: string;
    qty: string;
    checked: boolean;
    comments: string;
  };
}

export interface DutyManagerCheck {
  id: string;
  text: string;
  remarks: string;
}

export interface ScaleTestVehicle {
  regNo: string;
  axleType: string;
  mobileGvw: number | "";
  multiDeckGvw: number | "";
}

export const INITIAL_CHECKLIST_ITEMS_PAGE1: MobileChecklistItem[] = [
  { id: 1, name: "15-ton Wheel Load Scale (WL 108 Scale)", qty: "2", checked: true, comments: "OK" },
  { id: 2, name: "Lockable Metallic Scale Casing", qty: "1", checked: true, comments: "OK (NOT LOCKABLE)" },
  { id: 3, name: "AC/DC Power Adapter for Scale", qty: "1", checked: true, comments: "OK (TECHNICIAN)" },
  { id: 4, name: "5m load scale connecting Cable (E Cable 6920.2)", qty: "1", checked: true, comments: "OK" },
  { id: 5, name: "10m load scale connecting Cable (E Cable 6920.3)", qty: "1", checked: true, comments: "OK" },
  { id: 6, name: "Terminating Plug/ Connecter (E 6919.0)", qty: "2", checked: true, comments: "OK" },
  { id: 7, name: "PC Interface with Wireless Option (E 9023.1)", qty: "1", checked: true, comments: "OK" },
  { id: 8, name: "Levelling Mats (2.8m×0.9m×17mm)(D 12535.0)", qty: "4", checked: true, comments: "WORNOUT" },
  { id: 9, name: "Reflective Traffic Cones", qty: "6", checked: true, comments: "OK (5 PRESENT)" },
  { id: 10, name: "5M Bosch Telescopic Survey Levelling Staff", qty: "1", checked: true, comments: "OK" },
  { id: 11, name: "50M Steel Tape Measure", qty: "1", checked: true, comments: "OK" },
  { id: 12, name: "Laptop and the Charger", qty: "1", checked: true, comments: "OK" },
  { id: 13, name: "Bag to Carry Laptop and Other Accessories", qty: "1", checked: true, comments: "OK" },
  { id: 14, name: "Printer", qty: "1", checked: true, comments: "N/A" },
  { id: 15, name: "Digital Camera", qty: "1", checked: true, comments: "OK (POLICE)" },
  { id: 16, name: "Mobile Phone", qty: "1", checked: true, comments: "OK" },
  {
    id: 17,
    name: "12Vdc to 240Vac Power Inverter",
    qty: "1",
    checked: true,
    comments: "N/A",
    subItem: {
      name: "LED Portable Rechargeable Torches",
      qty: "2",
      checked: true,
      comments: "OK"
    }
  },
  { id: 18, name: "Casio Calculator", qty: "1", checked: true, comments: "N/A" },
  { id: 19, name: "Certificate of Compliance Book", qty: "1", checked: true, comments: "OK" },
  { id: 20, name: "Prohibition Order Book", qty: "1", checked: true, comments: "OK" },
  { id: 21, name: "Notice to Attend Court (NTAC)", qty: "1", checked: true, comments: "OK" },
  { id: 22, name: "Certificates of Verification (Scales, Staff & Steel Tape)", qty: "4", checked: true, comments: "OK" },
  { id: 23, name: "Umbrella (s)", qty: "2", checked: true, comments: "ONE OK" },
  { id: 24, name: "Adjustable Spanner", qty: "1", checked: true, comments: "N/A" },
  { id: 25, name: "Hacksaw", qty: "1", checked: true, comments: "N/A" },
  { id: 26, name: "Claw Hammer", qty: "1", checked: true, comments: "N/A" },
  { id: 27, name: "Combined Spanner Size 10,12,13, 14", qty: "1 Each", checked: true, comments: "N/A" },
  { id: 28, name: "T- Socket Spanner Size 10,12,13, 14", qty: "1 Each", checked: true, comments: "N/A" },
  { id: 29, name: "Combination Pliers", qty: "1", checked: true, comments: "N/A" },
  { id: 30, name: "Screw driver (Flat & Phillips head)", qty: "1 Each", checked: true, comments: "N/A" },
  { id: 31, name: "Roadblock Spikes", qty: "2", checked: true, comments: "N/A" },
  { id: 32, name: "Hand Broom", qty: "1", checked: true, comments: "N/A" }
];

export const INITIAL_ITEM_33: MobileChecklistItem = {
  id: 33,
  name: "Vehicle Telematics (Confirm the lights are on)",
  qty: "3",
  checked: true,
  comments: "OK"
};

export const INITIAL_DUTY_MANAGER_CHECKS: DutyManagerCheck[] = [
  {
    id: "i",
    text: "Ensure All the Digital Mobile Plate Screws and Handles screws are tight and Intact, If loose have them tightened.",
    remarks: "OK"
  },
  {
    id: "ii",
    text: "Ensure that the Plates are Clean and from Accumulated Dirt on their Surfaces.",
    remarks: "Cleaned"
  },
  {
    id: "iii",
    text: "Ensure that the Plates are Fully Charged (100%) with at Least 20% as Minimum Charge.",
    remarks: "88% and 87% Charged"
  },
  {
    id: "iv",
    text: "Ensure the WL 108 Scales are Not Placed or Operated Under Water.",
    remarks: "DM Informed"
  },
  {
    id: "v",
    text: "Ensure that both Connecting cables are working and in good condition before deployment",
    remarks: "OK"
  }
];

export const INITIAL_SCALE_TEST_VEHICLES: ScaleTestVehicle[] = [
  {
    regNo: "KDY 916G",
    axleType: "2A",
    mobileGvw: 18450,
    multiDeckGvw: 18520
  },
  {
    regNo: "KDK 065S",
    axleType: "2A",
    mobileGvw: 14850,
    multiDeckGvw: 15060
  },
  {
    regNo: "KDH 672Z",
    axleType: "2A",
    mobileGvw: 15350,
    multiDeckGvw: 15540
  }
];

export default function MobileChecklistPage() {
  const [user, setUser] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<"inspection" | "archive" | "issues" | "deliveries">("inspection");
  const [viewMode, setViewMode] = useState<"document" | "quick">("document");

  // Operational Metadata
  const [leavingForMobile, setLeavingForMobile] = useState(true);
  const [backToOffice, setBackToOffice] = useState(false);
  const [stationName, setStationName] = useState("JUJA WB MOBILE");
  const [scalesSno1, setScalesSno1] = useState("658");
  const [scalesSno2, setScalesSno2] = useState("659");
  const [reportDate, setReportDate] = useState("04/11/2026");
  const [inspectionTime, setInspectionTime] = useState("2100 HRS");
  const [vehicleReg, setVehicleReg] = useState("KDC 049L");

  // Checklist Items
  const [itemsPage1, setItemsPage1] = useState<MobileChecklistItem[]>(INITIAL_CHECKLIST_ITEMS_PAGE1);
  const [item33, setItem33] = useState<MobileChecklistItem>(INITIAL_ITEM_33);

  // Page 2 Sections
  const [dutyManagerChecks, setDutyManagerChecks] = useState<DutyManagerCheck[]>(INITIAL_DUTY_MANAGER_CHECKS);
  const [scaleTestVehicles, setScaleTestVehicles] = useState<ScaleTestVehicle[]>(INITIAL_SCALE_TEST_VEHICLES);
  const [comments, setComments] = useState(
    "① Weight difference are within the acceptable range.\n② Scale SN 659 has a broken seal.\n③ Measuring tape rotating handle broken.\n④ The scales need calibration."
  );

  // Signatures
  const [verifiedBy, setVerifiedBy] = useState({
    name: "Jemimah K.",
    sign: "Jemimah K.",
    date: "04/11/2026"
  });
  const [confirmedBy, setConfirmedBy] = useState({
    name: "Ribiro",
    sign: "Ribiro",
    date: "04/11/2026"
  });
  const [approvedBy, setApprovedBy] = useState({
    name: "Walshwade Okxwe",
    sign: "Walshwade Okxwe",
    date: "04/11/2026"
  });

  // Backend Lists
  const [entries, setEntries] = useState<any[]>([]);
  const [issues, setIssues] = useState<any[]>([]);
  const [deliveryNotes, setDeliveryNotes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingStatus, setSavingStatus] = useState<string | null>(null);
  const [downloadingDocx, setDownloadingDocx] = useState(false);

  // Modals
  const [isIssueModalOpen, setIsIssueModalOpen] = useState(false);
  const [newIssueEquipment, setNewIssueEquipment] = useState("");
  const [newIssueDesc, setNewIssueDesc] = useState("");
  const [newIssueHandler, setNewIssueHandler] = useState("");
  const [newIssueSeverity, setNewIssueSeverity] = useState("Medium");

  const [isDeliveryModalOpen, setIsDeliveryModalOpen] = useState(false);
  const [newDelItem, setNewDelItem] = useState("");
  const [newDelSerial, setNewDelSerial] = useState("");
  const [newDelCondition, setNewDelCondition] = useState("Brand New - Calibrated");
  const [newDelPurpose, setNewDelPurpose] = useState("Mobile Operations Primary Equipment");
  const [newDelBy, setNewDelBy] = useState("");
  const [newDelReceivedBy, setNewDelReceivedBy] = useState("");

  useEffect(() => {
    const loggedUser = getLoggedInUser();
    setUser(loggedUser);
    if (loggedUser?.full_name || loggedUser?.username) {
      setApprovedBy((prev) => ({
        ...prev,
        name: prev.name || loggedUser.full_name || loggedUser.username
      }));
    }

    async function loadData() {
      try {
        setLoading(true);
        const [entriesRes, issuesRes, delRes] = await Promise.all([
          getMobileChecklistEntries(),
          getEquipmentIssues(),
          getDeliveryNotes()
        ]);
        setEntries(entriesRes.entries || []);
        setIssues(issuesRes.issues || []);
        setDeliveryNotes(delRes.notes || []);
      } catch (err) {
        console.error("Failed to load checklist data:", err);
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, []);

  const handleItemCheck = (id: number, checked: boolean) => {
    if (id === 33) {
      setItem33((prev) => ({ ...prev, checked }));
      return;
    }
    setItemsPage1((prev) =>
      prev.map((item) => (item.id === id ? { ...item, checked } : item))
    );
  };

  const handleItemComment = (id: number, comments: string) => {
    if (id === 33) {
      setItem33((prev) => ({ ...prev, comments }));
      return;
    }
    setItemsPage1((prev) =>
      prev.map((item) => (item.id === id ? { ...item, comments } : item))
    );
  };

  const handleSubItemCheck = (id: number, checked: boolean) => {
    setItemsPage1((prev) =>
      prev.map((item) =>
        item.id === id && item.subItem
          ? { ...item, subItem: { ...item.subItem, checked } }
          : item
      )
    );
  };

  const handleSubItemComment = (id: number, comments: string) => {
    setItemsPage1((prev) =>
      prev.map((item) =>
        item.id === id && item.subItem
          ? { ...item, subItem: { ...item.subItem, comments } }
          : item
      )
    );
  };

  const handleDutyCheckRemark = (id: string, remarks: string) => {
    setDutyManagerChecks((prev) =>
      prev.map((c) => (c.id === id ? { ...c, remarks } : c))
    );
  };

  const handleVehicleChange = (index: number, field: keyof ScaleTestVehicle, value: any) => {
    setScaleTestVehicles((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
  };

  const getChecklistPayload = () => {
    const primaryVeh = scaleTestVehicles[0] || {};
    return {
      date: reportDate,
      time: inspectionTime,
      station: stationName,
      leaving_for_mobile: leavingForMobile,
      back_to_office: backToOffice,
      scales_sno: scalesSno1,
      scales_sno_two: scalesSno2,
      vehicle_reg: vehicleReg,
      mobile_scale_gvw: Number(primaryVeh.mobileGvw) || 0,
      multideck_scale_gvw: Number(primaryVeh.multiDeckGvw) || 0,
      items: [...itemsPage1, item33],
      duty_manager_remarks: dutyManagerChecks,
      scale_test_vehicles: scaleTestVehicles,
      comments,
      verified_by_incoming: verifiedBy,
      confirmed_by_outgoing: confirmedBy,
      approved_by_technical: approvedBy,
      technician_name: approvedBy.name || user?.username || "Technical Officer"
    };
  };

  const handleSaveChecklist = async () => {
    try {
      setSavingStatus("saving");
      const payload = getChecklistPayload();

      const res = await saveMobileChecklistEntry(payload);
      if (res.entry) {
        setEntries((prev) => [res.entry, ...prev]);
        setSavingStatus("saved");
        setTimeout(() => setSavingStatus(null), 3500);
      }
    } catch (err) {
      console.error("Save error:", err);
      setSavingStatus("error");
    }
  };

  const handleDownloadDocx = async () => {
    try {
      setDownloadingDocx(true);
      const payload = getChecklistPayload();
      const blob = await generateMobileChecklistDocx(payload);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const cleanDate = (reportDate || "MOBILE").replace(/[/\\:]/g, ".");
      const cleanStation = (stationName || "WEIGHBRIDGE").replace(/\s+/g, "_");
      a.download = `MOBILE_CHECKLIST_${cleanStation}_${cleanDate}.docx`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err: any) {
      console.error("Failed to generate DOCX:", err);
      alert("Failed to generate Word document: " + (err?.message || "Please check backend connection."));
    } finally {
      setDownloadingDocx(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleResetToBaseline = () => {
    if (confirm("Reset checklist fields to reference sample data?")) {
      setLeavingForMobile(true);
      setBackToOffice(false);
      setStationName("JUJA WB MOBILE");
      setScalesSno1("658");
      setScalesSno2("659");
      setReportDate("04/11/2026");
      setInspectionTime("2100 HRS");
      setVehicleReg("KDC 049L");
      setItemsPage1(INITIAL_CHECKLIST_ITEMS_PAGE1);
      setItem33(INITIAL_ITEM_33);
      setDutyManagerChecks(INITIAL_DUTY_MANAGER_CHECKS);
      setScaleTestVehicles(INITIAL_SCALE_TEST_VEHICLES);
      setComments(
        "① Weight difference are within the acceptable range.\n② Scale SN 659 has a broken seal.\n③ Measuring tape rotating handle broken.\n④ The scales need calibration."
      );
    }
  };

  const isDutyManagerOrAdmin =
    user?.role === "admin" ||
    user?.role === "developer" ||
    user?.role === "duty_manager" ||
    user?.role === "viewer_duty_manager";

  return (
    <ReportsLayout>
      <div className="space-y-6">
        {/* Top Control Bar (Hidden during Print) */}
        <div className="print:hidden rounded-2xl border border-cyan-500/30 bg-gradient-to-r from-[#0c2e4e] via-[#0b253f] to-[#071827] p-5 shadow-xl">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-cyan-500/10 px-3 py-1 text-xs font-semibold text-cyan-300 border border-cyan-500/20">
                  <ClipboardCheck size={12} className="animate-pulse" /> Doc Ref: DNK/AFRKE/LV3/WBS/018/FM03
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300 border border-emerald-500/20">
                  Revision 01
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-cyan-400/10 px-2.5 py-0.5 text-[11px] font-mono text-cyan-200 border border-cyan-400/30">
                  Official KeNHA/Danka Form
                </span>
              </div>
              <h1 className="mt-2.5 text-2xl font-black tracking-tight text-white flex items-center gap-2">
                Mobile Checklist System
              </h1>
              <p className="mt-0.5 text-xs text-slate-300">
                Exact physical replica of the 2-page Mobile Checklist document (Leaving for Mobile & Back to Office).
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleResetToBaseline}
                className="flex items-center gap-1.5 rounded-lg border border-cyan-800 bg-[#071827] px-3 py-2 text-xs font-semibold text-cyan-300 hover:bg-cyan-900/30 hover:text-white transition"
                title="Fill reference sample values"
              >
                <Sparkles size={14} className="text-amber-400" />
                Fill Sample Data
              </button>

              <button
                type="button"
                onClick={handlePrint}
                className="flex items-center gap-1.5 rounded-lg border border-cyan-700 bg-cyan-950/70 px-3.5 py-2 text-xs font-bold text-cyan-200 hover:bg-cyan-500/20 transition shadow-sm"
              >
                <Printer size={15} />
                Print / Export PDF
              </button>

              <button
                type="button"
                onClick={handleDownloadDocx}
                disabled={downloadingDocx}
                className="flex items-center gap-1.5 rounded-lg border border-indigo-500/40 bg-indigo-950/70 px-3.5 py-2 text-xs font-bold text-indigo-200 hover:bg-indigo-900/50 hover:text-white transition shadow-sm disabled:opacity-50"
                title="Download as official Microsoft Word document (.docx)"
              >
                <FileText size={15} className="text-indigo-400" />
                {downloadingDocx ? "Generating DOCX..." : "Download Word (.docx)"}
              </button>

              <button
                type="button"
                onClick={handleSaveChecklist}
                disabled={savingStatus === "saving"}
                className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-cyan-500 to-cyan-400 px-4 py-2 text-xs font-black text-slate-950 hover:from-cyan-400 hover:to-cyan-300 transition shadow-md disabled:opacity-50"
              >
                <ClipboardCheck size={15} />
                {savingStatus === "saving" ? "Saving..." : savingStatus === "saved" ? "✓ Saved" : "Save Shift Entry"}
              </button>
            </div>
          </div>

          {savingStatus === "saved" && (
            <div className="mt-3 rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-2 text-xs font-semibold text-emerald-200 flex items-center gap-2">
              <CheckCircle2 size={14} /> Checklist saved to active monthly archive!
            </div>
          )}
        </div>

        {/* Tab Selector (Hidden during Print) */}
        <div className="print:hidden flex flex-wrap items-center gap-2 rounded-xl bg-[#071827] p-1.5 border border-cyan-900/40">
          <button
            onClick={() => setActiveTab("inspection")}
            className={`flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg transition-all ${
              activeTab === "inspection"
                ? "bg-cyan-500 text-slate-950 shadow-md"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <ClipboardCheck size={16} />
            Official Checklist Form (Pages 1 & 2)
          </button>

          <button
            onClick={() => setActiveTab("archive")}
            className={`flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg transition-all ${
              activeTab === "archive"
                ? "bg-cyan-500 text-slate-950 shadow-md"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <FileText size={16} />
            Approved Monthly Archive ({entries.length})
          </button>

          <button
            onClick={() => setActiveTab("issues")}
            className={`flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg transition-all ${
              activeTab === "issues"
                ? "bg-cyan-500 text-slate-950 shadow-md"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <Wrench size={16} />
            Equipment Issues Log ({issues.filter((i) => i.status !== "Resolved").length} Pending)
          </button>

          <button
            onClick={() => setActiveTab("deliveries")}
            className={`flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg transition-all ${
              activeTab === "deliveries"
                ? "bg-cyan-500 text-slate-950 shadow-md"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <Package size={16} />
            Scale Equipment Delivery Notes ({deliveryNotes.length})
          </button>
        </div>

        {/* ========================================================================= */}
        {/* TAB 1: EXACT REPLICA OF THE PHYSICAL 2-PAGE MOBILE CHECKLIST DOCUMENT      */}
        {/* ========================================================================= */}
        {activeTab === "inspection" && (
          <div className="flex flex-col items-center gap-8 py-2">
            {/* -------------------- PAGE 1 -------------------- */}
            <div className="w-full max-w-[850px] bg-white text-slate-900 border border-slate-300 shadow-2xl p-6 sm:p-8 rounded-sm font-sans text-xs print:p-0 print:border-none print:shadow-none print:max-w-none print:w-full print:page-break-after-always">
              {/* Header Box with Danka logo & Document Control table */}
              <div className="border border-slate-900 grid grid-cols-12 text-[11px] leading-tight">
                {/* Logo Section */}
                <div className="col-span-4 border-r border-slate-900 p-3 flex items-center justify-center bg-white">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/dnk.png" alt="DANKA" className="max-h-16 max-w-full object-contain" />
                </div>

                {/* Document Control Matrix */}
                <div className="col-span-8 grid grid-cols-6 divide-x divide-y divide-slate-900 text-[10px]">
                  {/* Row 1 */}
                  <div className="p-1 font-bold bg-slate-100">Review</div>
                  <div className="p-1 font-mono">02/03/2026</div>
                  <div className="p-1 font-bold bg-slate-100">Next Review</div>
                  <div className="p-1 font-mono">Jan 2027</div>
                  <div className="p-1 font-bold bg-slate-100">Created</div>
                  <div className="p-1 font-mono">23/02/2026</div>

                  {/* Row 2 */}
                  <div className="p-1 font-bold bg-slate-100">Revision</div>
                  <div className="p-1 font-mono">01</div>
                  <div className="p-1 font-bold bg-slate-100">Doc Ref No:</div>
                  <div className="col-span-3 p-1 font-mono font-bold tracking-tight">DNK/AFRKE/LV3/WBS/018/FM03</div>

                  {/* Row 3 */}
                  <div className="p-1 font-bold bg-slate-100">Author</div>
                  <div className="col-span-3 p-1 font-medium flex items-center">Quality Manager</div>
                  <div className="col-span-2 p-1 flex items-center justify-center bg-blue-50/30">
                    <span
                      style={{ fontFamily: "'Segoe Script', 'Brush Script MT', 'Dancing Script', cursive", color: "#10368a" }}
                      className="text-base font-bold tracking-widest italic select-none transform -rotate-2"
                    >
                      KCM
                    </span>
                  </div>

                  {/* Row 4 */}
                  <div className="p-1 font-bold bg-slate-100">Reviewer</div>
                  <div className="col-span-2 p-1 font-medium flex items-center">Operations Manager</div>
                  <div className="p-1 font-bold bg-slate-100 text-[9px] flex items-center">Technical Manager</div>
                  <div className="col-span-2 p-1 flex items-center justify-center bg-blue-50/30">
                    <span
                      style={{ fontFamily: "'Segoe Script', 'Brush Script MT', 'Dancing Script', cursive", color: "#10368a" }}
                      className="text-base font-bold tracking-widest italic select-none transform -rotate-1"
                    >
                      HL
                    </span>
                  </div>

                  {/* Row 5 */}
                  <div className="p-1 font-bold bg-slate-100">Approver</div>
                  <div className="col-span-3 p-1 font-bold flex items-center">Managing Director</div>
                  <div className="col-span-2 p-1 flex items-center justify-center bg-blue-50/30">
                    <span
                      style={{ fontFamily: "'Segoe Script', 'Brush Script MT', 'Dancing Script', cursive", color: "#10368a" }}
                      className="text-base font-bold tracking-widest italic select-none transform rotate-1"
                    >
                      MD
                    </span>
                  </div>
                </div>
              </div>

              {/* Title Banner */}
              <div className="mt-1 bg-slate-800 text-white font-bold text-center text-sm py-1 tracking-wider uppercase">
                Mobile Checklist
              </div>

              {/* Checkboxes & Inspection Parameters Header */}
              <div className="mt-2 text-xs">
                {/* Checkbox line: Leaving for Mobile / Back to Office */}
                <div className="flex items-center gap-8 py-1 font-medium">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={leavingForMobile}
                      onChange={(e) => {
                        setLeavingForMobile(e.target.checked);
                        if (e.target.checked) setBackToOffice(false);
                      }}
                      className="h-4 w-4 rounded border-slate-700 text-slate-900 focus:ring-0"
                    />
                    <span className="font-bold">Leaving for Mobile</span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={backToOffice}
                      onChange={(e) => {
                        setBackToOffice(e.target.checked);
                        if (e.target.checked) setLeavingForMobile(false);
                      }}
                      className="h-4 w-4 rounded border-slate-700 text-slate-900 focus:ring-0"
                    />
                    <span className="font-bold">Back to Office</span>
                  </label>
                </div>

                {/* Line 1: Station & Scales S/No */}
                <div className="grid grid-cols-12 gap-2 items-center py-1 border-b border-dotted border-slate-400">
                  <div className="col-span-7 flex items-center gap-1.5">
                    <span className="font-bold whitespace-nowrap">Station:</span>
                    <input
                      type="text"
                      value={stationName}
                      onChange={(e) => setStationName(e.target.value.toUpperCase())}
                      className="flex-1 border-b border-slate-500 font-bold uppercase px-1 py-0.5 text-xs text-blue-900 outline-none focus:border-blue-600 bg-transparent"
                    />
                  </div>

                  <div className="col-span-5 flex items-center gap-1">
                    <span className="font-bold whitespace-nowrap">Scales S/No:</span>
                    <input
                      type="text"
                      value={scalesSno1}
                      onChange={(e) => setScalesSno1(e.target.value.toUpperCase())}
                      className="w-16 text-center border-b border-slate-500 font-bold uppercase px-1 text-xs text-blue-900 outline-none focus:border-blue-600 bg-transparent"
                      placeholder="658"
                    />
                    <span className="font-bold">&</span>
                    <input
                      type="text"
                      value={scalesSno2}
                      onChange={(e) => setScalesSno2(e.target.value.toUpperCase())}
                      className="w-16 text-center border-b border-slate-500 font-bold uppercase px-1 text-xs text-blue-900 outline-none focus:border-blue-600 bg-transparent"
                      placeholder="659"
                    />
                  </div>
                </div>

                {/* Line 2: Date, Time & Mobile Vehicle Number Plate */}
                <div className="grid grid-cols-12 gap-2 items-center py-1.5 border-b border-dotted border-slate-400">
                  <div className="col-span-3 flex items-center gap-1.5">
                    <span className="font-bold whitespace-nowrap">Date:</span>
                    <input
                      type="text"
                      value={reportDate}
                      onChange={(e) => setReportDate(e.target.value)}
                      className="flex-1 border-b border-slate-500 font-bold px-1 py-0.5 text-xs text-blue-900 outline-none focus:border-blue-600 bg-transparent"
                      placeholder="DD/MM/YYYY"
                    />
                  </div>

                  <div className="col-span-3 flex items-center gap-1.5">
                    <span className="font-bold whitespace-nowrap">Time:</span>
                    <input
                      type="text"
                      value={inspectionTime}
                      onChange={(e) => setInspectionTime(e.target.value.toUpperCase())}
                      className="flex-1 border-b border-slate-500 font-bold uppercase px-1 py-0.5 text-xs text-blue-900 outline-none focus:border-blue-600 bg-transparent"
                      placeholder="2100 HRS"
                    />
                  </div>

                  <div className="col-span-6 flex items-center gap-1.5">
                    <span className="font-bold whitespace-nowrap">Mobile Vehicle Number Plate:</span>
                    <input
                      type="text"
                      value={vehicleReg}
                      onChange={(e) => setVehicleReg(e.target.value.toUpperCase())}
                      className="flex-1 border-b border-slate-500 font-bold uppercase px-1 py-0.5 text-xs text-blue-900 outline-none focus:border-blue-600 bg-transparent"
                      placeholder="KDC 049L"
                    />
                  </div>
                </div>
              </div>

              {/* Table of Items 1 to 32 */}
              <div className="mt-2 border border-slate-900">
                <table className="w-full border-collapse text-[10px] leading-tight">
                  <thead>
                    <tr className="border-b border-slate-900 bg-slate-100 font-bold text-center">
                      <th className="py-1 px-1.5 border-r border-slate-900 w-10">Item</th>
                      <th className="py-1 px-2 border-r border-slate-900 text-left">Description</th>
                      <th className="py-1 px-1.5 border-r border-slate-900 w-20">Quantity<br />(Pcs)</th>
                      <th className="py-1 px-1.5 border-r border-slate-900 w-14">Checked<br />(✓)</th>
                      <th className="py-1 px-2 text-center w-48">Comments</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-400">
                    {itemsPage1.map((item) => (
                      <tr key={item.id} className="hover:bg-cyan-50/50">
                        <td className="py-0.5 px-1.5 border-r border-slate-900 text-center font-bold">{item.id}.</td>
                        <td className="py-0.5 px-2 border-r border-slate-900">
                          <div>{item.name}</div>
                          {item.subItem && (
                            <div className="mt-0.5 pt-0.5 border-t border-slate-200 text-slate-700">
                              {item.subItem.name}
                            </div>
                          )}
                        </td>
                        <td className="py-0.5 px-1.5 border-r border-slate-900 text-center font-medium">
                          <div>{item.qty}</div>
                          {item.subItem && (
                            <div className="mt-0.5 pt-0.5 border-t border-slate-200">
                              {item.subItem.qty}
                            </div>
                          )}
                        </td>
                        <td className="py-0.5 px-1.5 border-r border-slate-900 text-center">
                          <input
                            type="checkbox"
                            checked={item.checked}
                            onChange={(e) => handleItemCheck(item.id, e.target.checked)}
                            className="h-3.5 w-3.5 rounded border-slate-700 text-blue-700 focus:ring-0 cursor-pointer"
                          />
                          {item.subItem && (
                            <div className="mt-0.5 pt-0.5 border-t border-slate-200">
                              <input
                                type="checkbox"
                                checked={item.subItem.checked}
                                onChange={(e) => handleSubItemCheck(item.id, e.target.checked)}
                                className="h-3.5 w-3.5 rounded border-slate-700 text-blue-700 focus:ring-0 cursor-pointer"
                              />
                            </div>
                          )}
                        </td>
                        <td className="py-0.5 px-1">
                          <input
                            type="text"
                            value={item.comments}
                            onChange={(e) => handleItemComment(item.id, e.target.value.toUpperCase())}
                            className="w-full bg-transparent px-1 font-medium text-slate-900 uppercase outline-none focus:bg-cyan-50 border-b border-transparent focus:border-cyan-400"
                          />
                          {item.subItem && (
                            <div className="mt-0.5 pt-0.5 border-t border-slate-200">
                              <input
                                type="text"
                                value={item.subItem.comments}
                                onChange={(e) => handleSubItemComment(item.id, e.target.value.toUpperCase())}
                                className="w-full bg-transparent px-1 font-medium text-slate-900 uppercase outline-none focus:bg-cyan-50 border-b border-transparent focus:border-cyan-400"
                              />
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Official Seal Watermark (bottom right of Page 1) */}
              <div className="mt-2 flex justify-end text-[10px] text-slate-400 pr-4">
                <span>[ KeNHA Official Station Stamp Area ]</span>
              </div>
            </div>

            {/* -------------------- PAGE 2 -------------------- */}
            <div className="w-full max-w-[850px] bg-white text-slate-900 border border-slate-300 shadow-2xl p-6 sm:p-8 rounded-sm font-sans text-xs print:p-0 print:border-none print:shadow-none print:max-w-none print:w-full">
              {/* Header Box with Danka logo & Document Control table (Repeated on Page 2) */}
              <div className="border border-slate-900 grid grid-cols-12 text-[11px] leading-tight">
                {/* Logo Section */}
                <div className="col-span-4 border-r border-slate-900 p-3 flex items-center justify-center bg-white">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/dnk.png" alt="DANKA" className="max-h-16 max-w-full object-contain" />
                </div>

                {/* Document Control Matrix */}
                <div className="col-span-8 grid grid-cols-6 divide-x divide-y divide-slate-900 text-[10px]">
                  {/* Row 1 */}
                  <div className="p-1 font-bold bg-slate-100">Review</div>
                  <div className="p-1 font-mono">02/03/2026</div>
                  <div className="p-1 font-bold bg-slate-100">Next Review</div>
                  <div className="p-1 font-mono">Jan 2027</div>
                  <div className="p-1 font-bold bg-slate-100">Created</div>
                  <div className="p-1 font-mono">23/02/2026</div>

                  {/* Row 2 */}
                  <div className="p-1 font-bold bg-slate-100">Revision</div>
                  <div className="p-1 font-mono">01</div>
                  <div className="p-1 font-bold bg-slate-100">Doc Ref No:</div>
                  <div className="col-span-3 p-1 font-mono font-bold tracking-tight">DNK/AFRKE/LV3/WBS/018/FM03</div>

                  {/* Row 3 */}
                  <div className="p-1 font-bold bg-slate-100">Author</div>
                  <div className="col-span-3 p-1 font-medium flex items-center">Quality Manager</div>
                  <div className="col-span-2 p-1 flex items-center justify-center bg-blue-50/30">
                    <span
                      style={{ fontFamily: "'Segoe Script', 'Brush Script MT', 'Dancing Script', cursive", color: "#10368a" }}
                      className="text-base font-bold tracking-widest italic select-none transform -rotate-2"
                    >
                      KCM
                    </span>
                  </div>

                  {/* Row 4 */}
                  <div className="p-1 font-bold bg-slate-100">Reviewer</div>
                  <div className="col-span-2 p-1 font-medium flex items-center">Operations Manager</div>
                  <div className="p-1 font-bold bg-slate-100 text-[9px] flex items-center">Technical Manager</div>
                  <div className="col-span-2 p-1 flex items-center justify-center bg-blue-50/30">
                    <span
                      style={{ fontFamily: "'Segoe Script', 'Brush Script MT', 'Dancing Script', cursive", color: "#10368a" }}
                      className="text-base font-bold tracking-widest italic select-none transform -rotate-1"
                    >
                      HL
                    </span>
                  </div>

                  {/* Row 5 */}
                  <div className="p-1 font-bold bg-slate-100">Approver</div>
                  <div className="col-span-3 p-1 font-bold flex items-center">Managing Director</div>
                  <div className="col-span-2 p-1 flex items-center justify-center bg-blue-50/30">
                    <span
                      style={{ fontFamily: "'Segoe Script', 'Brush Script MT', 'Dancing Script', cursive", color: "#10368a" }}
                      className="text-base font-bold tracking-widest italic select-none transform rotate-1"
                    >
                      MD
                    </span>
                  </div>
                </div>
              </div>

              {/* Title Banner */}
              <div className="mt-1 bg-slate-800 text-white font-bold text-center text-sm py-1 tracking-wider uppercase">
                Mobile Checklist
              </div>

              {/* Item 33 Row */}
              <div className="mt-2 border border-slate-900">
                <table className="w-full border-collapse text-[10px] leading-tight">
                  <tbody>
                    <tr>
                      <td className="py-1 px-1.5 border-r border-slate-900 w-10 text-center font-bold">33.</td>
                      <td className="py-1 px-2 border-r border-slate-900 font-medium">{item33.name}</td>
                      <td className="py-1 px-1.5 border-r border-slate-900 w-20 text-center">{item33.qty}</td>
                      <td className="py-1 px-1.5 border-r border-slate-900 w-14 text-center">
                        <input
                          type="checkbox"
                          checked={item33.checked}
                          onChange={(e) => handleItemCheck(33, e.target.checked)}
                          className="h-3.5 w-3.5 rounded border-slate-700 text-blue-700 focus:ring-0 cursor-pointer"
                        />
                      </td>
                      <td className="py-1 px-1 w-48">
                        <input
                          type="text"
                          value={item33.comments}
                          onChange={(e) => handleItemComment(33, e.target.value.toUpperCase())}
                          className="w-full bg-transparent px-1 font-medium text-slate-900 uppercase outline-none focus:bg-cyan-50"
                        />
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Duty Manager / Technical Officer Checks */}
              <div className="mt-3 border border-slate-900">
                <div className="grid grid-cols-12 border-b border-slate-900 bg-slate-100 font-bold text-[10px] text-center">
                  <div className="col-span-8 p-1.5 border-r border-slate-900 text-center">
                    N.B: Outgoing Duty Manager /Technical Officer Kindly check on the following
                  </div>
                  <div className="col-span-4 p-1.5 text-center">Remarks</div>
                </div>

                <div className="divide-y divide-slate-400 text-[10px]">
                  {dutyManagerChecks.map((check) => (
                    <div key={check.id} className="grid grid-cols-12 items-center hover:bg-slate-50">
                      <div className="col-span-8 p-1.5 border-r border-slate-900 flex items-start gap-1">
                        <span className="font-bold">{check.id})</span>
                        <span>{check.text}</span>
                      </div>
                      <div className="col-span-4 p-1">
                        <input
                          type="text"
                          value={check.remarks}
                          onChange={(e) => handleDutyCheckRemark(check.id, e.target.value)}
                          className="w-full bg-transparent px-1 font-medium text-blue-900 outline-none border-b border-transparent focus:border-blue-500"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Scale Test and Comparison Table (3 Vehicles) */}
              <div className="mt-4 border border-slate-900">
                <div className="border-b border-slate-900 bg-slate-100 font-bold text-center text-xs py-1">
                  Scale Test and comparison
                </div>

                <table className="w-full border-collapse text-[10px] text-center">
                  <thead>
                    <tr className="border-b border-slate-900 bg-slate-50 font-bold">
                      <th className="py-1 px-2 border-r border-slate-900 text-left w-52">Parameter</th>
                      <th className="py-1 px-2 border-r border-slate-900 w-44">Vehicle 1</th>
                      <th className="py-1 px-2 border-r border-slate-900 w-44">Vehicle 2</th>
                      <th className="py-1 px-2 w-44">Vehicle 3</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-400">
                    {/* Vehicle Reg No */}
                    <tr>
                      <td className="py-1 px-2 border-r border-slate-900 text-left font-bold">Vehicle Reg. No.</td>
                      {scaleTestVehicles.map((v, idx) => (
                        <td key={idx} className="py-1 px-1 border-r border-slate-900 last:border-r-0">
                          <input
                            type="text"
                            value={v.regNo}
                            onChange={(e) => handleVehicleChange(idx, "regNo", e.target.value.toUpperCase())}
                            className="w-full text-center font-bold text-blue-900 uppercase bg-transparent outline-none"
                            placeholder="e.g. KDY 916G"
                          />
                        </td>
                      ))}
                    </tr>

                    {/* Axle Type */}
                    <tr>
                      <td className="py-1 px-2 border-r border-slate-900 text-left font-bold">Axle Type</td>
                      {scaleTestVehicles.map((v, idx) => (
                        <td key={idx} className="py-1 px-1 border-r border-slate-900 last:border-r-0">
                          <input
                            type="text"
                            value={v.axleType}
                            onChange={(e) => handleVehicleChange(idx, "axleType", e.target.value.toUpperCase())}
                            className="w-full text-center font-bold text-blue-900 uppercase bg-transparent outline-none"
                            placeholder="2A"
                          />
                        </td>
                      ))}
                    </tr>

                    {/* GVW Mobile Scale */}
                    <tr>
                      <td className="py-1 px-2 border-r border-slate-900 text-left font-bold">GVW Mobile Scale (Kgs)</td>
                      {scaleTestVehicles.map((v, idx) => (
                        <td key={idx} className="py-1 px-1 border-r border-slate-900 last:border-r-0 font-mono">
                          <input
                            type="number"
                            value={v.mobileGvw}
                            onChange={(e) => handleVehicleChange(idx, "mobileGvw", e.target.value ? Number(e.target.value) : "")}
                            className="w-full text-center font-bold text-blue-900 bg-transparent outline-none"
                            placeholder="18450"
                          />
                        </td>
                      ))}
                    </tr>

                    {/* GVW Multi-Deck Scale */}
                    <tr>
                      <td className="py-1 px-2 border-r border-slate-900 text-left font-bold">GVW Multi-Deck Scale (Kgs)</td>
                      {scaleTestVehicles.map((v, idx) => (
                        <td key={idx} className="py-1 px-1 border-r border-slate-900 last:border-r-0 font-mono">
                          <input
                            type="number"
                            value={v.multiDeckGvw}
                            onChange={(e) => handleVehicleChange(idx, "multiDeckGvw", e.target.value ? Number(e.target.value) : "")}
                            className="w-full text-center font-bold text-blue-900 bg-transparent outline-none"
                            placeholder="18520"
                          />
                        </td>
                      ))}
                    </tr>

                    {/* GVW Difference */}
                    <tr className="bg-slate-50 font-bold">
                      <td className="py-1 px-2 border-r border-slate-900 text-left">GVW Difference (Kgs)</td>
                      {scaleTestVehicles.map((v, idx) => {
                        const diff =
                          typeof v.mobileGvw === "number" && typeof v.multiDeckGvw === "number"
                            ? Math.abs(v.mobileGvw - v.multiDeckGvw)
                            : "-";
                        return (
                          <td key={idx} className="py-1 px-1 border-r border-slate-900 last:border-r-0 font-mono text-blue-900 text-xs">
                            {diff}
                          </td>
                        );
                      })}
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Comments Section */}
              <div className="mt-3 border border-slate-900 p-2">
                <div className="font-bold text-[11px] mb-1">Comments:</div>
                <textarea
                  rows={4}
                  value={comments}
                  onChange={(e) => setComments(e.target.value)}
                  className="w-full text-[10px] text-blue-950 bg-transparent outline-none font-sans leading-relaxed resize-y border border-slate-200 p-1"
                  placeholder="Enter comments, scale seal observations, measuring staff condition..."
                />
              </div>

              {/* Signatures Table */}
              <div className="mt-3 border border-slate-900">
                <table className="w-full border-collapse text-[10px] leading-tight text-center">
                  <thead>
                    <tr className="border-b border-slate-900 bg-slate-100 font-bold">
                      <th className="py-1 px-2 border-r border-slate-900 text-left w-56">Role</th>
                      <th className="py-1 px-2 border-r border-slate-900 w-44">Name</th>
                      <th className="py-1 px-2 border-r border-slate-900 w-36">Sign</th>
                      <th className="py-1 px-2 w-28">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-400">
                    {/* Incoming Duty Manager */}
                    <tr>
                      <td className="py-1 px-2 border-r border-slate-900 text-left font-bold">
                        Verified by: Incoming Duty Manager
                      </td>
                      <td className="py-1 px-1 border-r border-slate-900">
                        <input
                          type="text"
                          value={verifiedBy.name}
                          onChange={(e) => setVerifiedBy({ ...verifiedBy, name: e.target.value })}
                          className="w-full text-center bg-transparent outline-none font-medium text-blue-900"
                        />
                      </td>
                      <td className="py-1 px-1 border-r border-slate-900">
                        <input
                          type="text"
                          value={verifiedBy.sign}
                          onChange={(e) => setVerifiedBy({ ...verifiedBy, sign: e.target.value })}
                          style={{ fontFamily: "'Segoe Script', 'Brush Script MT', 'Dancing Script', cursive", color: "#10368a" }}
                          className="w-full text-center bg-transparent outline-none text-base font-bold italic tracking-wide select-none"
                        />
                      </td>
                      <td className="py-1 px-1 font-mono">
                        <input
                          type="text"
                          value={verifiedBy.date}
                          onChange={(e) => setVerifiedBy({ ...verifiedBy, date: e.target.value })}
                          className="w-full text-center bg-transparent outline-none font-mono text-blue-900"
                        />
                      </td>
                    </tr>

                    {/* Outgoing Duty Manager */}
                    <tr>
                      <td className="py-1 px-2 border-r border-slate-900 text-left font-bold">
                        Confirmed by: Outgoing Duty Manager
                      </td>
                      <td className="py-1 px-1 border-r border-slate-900">
                        <input
                          type="text"
                          value={confirmedBy.name}
                          onChange={(e) => setConfirmedBy({ ...confirmedBy, name: e.target.value })}
                          className="w-full text-center bg-transparent outline-none font-medium text-blue-900"
                        />
                      </td>
                      <td className="py-1 px-1 border-r border-slate-900">
                        <input
                          type="text"
                          value={confirmedBy.sign}
                          onChange={(e) => setConfirmedBy({ ...confirmedBy, sign: e.target.value })}
                          style={{ fontFamily: "'Segoe Script', 'Brush Script MT', 'Dancing Script', cursive", color: "#10368a" }}
                          className="w-full text-center bg-transparent outline-none text-base font-bold italic tracking-wide select-none"
                        />
                      </td>
                      <td className="py-1 px-1 font-mono">
                        <input
                          type="text"
                          value={confirmedBy.date}
                          onChange={(e) => setConfirmedBy({ ...confirmedBy, date: e.target.value })}
                          className="w-full text-center bg-transparent outline-none font-mono text-blue-900"
                        />
                      </td>
                    </tr>

                    {/* Technical Officer */}
                    <tr>
                      <td className="py-1 px-2 border-r border-slate-900 text-left font-bold">
                        Approved by: Technical Officer
                      </td>
                      <td className="py-1 px-1 border-r border-slate-900">
                        <input
                          type="text"
                          value={approvedBy.name}
                          onChange={(e) => setApprovedBy({ ...approvedBy, name: e.target.value })}
                          className="w-full text-center bg-transparent outline-none font-medium text-blue-900"
                        />
                      </td>
                      <td className="py-1 px-1 border-r border-slate-900">
                        <input
                          type="text"
                          value={approvedBy.sign}
                          onChange={(e) => setApprovedBy({ ...approvedBy, sign: e.target.value })}
                          style={{ fontFamily: "'Segoe Script', 'Brush Script MT', 'Dancing Script', cursive", color: "#10368a" }}
                          className="w-full text-center bg-transparent outline-none text-base font-bold italic tracking-wide select-none"
                        />
                      </td>
                      <td className="py-1 px-1 font-mono">
                        <input
                          type="text"
                          value={approvedBy.date}
                          onChange={(e) => setApprovedBy({ ...approvedBy, date: e.target.value })}
                          className="w-full text-center bg-transparent outline-none font-mono text-blue-900"
                        />
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Bottom Notice Note */}
              <div className="mt-2 text-[9px] text-slate-600 leading-tight italic">
                Note: The form after completion must be sent by the technical officer to the OPM, AOPM, CM, ICTM, ICTS, QM, TM and T.S. on daily basis when the mobile team is back to the office.
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 2: APPROVED MONTHLY ARCHIVE                                           */}
        {/* ========================================================================= */}
        {activeTab === "archive" && (
          <div className="rounded-xl border border-cyan-900/50 bg-[#0b2135]/60 p-6 shadow-xl backdrop-blur-md">
            <div className="flex items-center justify-between border-b border-cyan-950 pb-4 mb-5">
              <div>
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <FileText className="text-cyan-400" size={18} />
                  Approved Shift Checklists Archive (Active Month Rolling Retention)
                </h2>
                <p className="text-xs text-slate-400">
                  Compressed and verified checklists for Day & Night shift operations. Automatically retains current month entries.
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm text-slate-300">
                <thead>
                  <tr className="border-b border-cyan-900/50 text-xs font-bold uppercase tracking-wider text-slate-400 bg-[#071827]">
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Station</th>
                    <th className="py-3 px-4">Scales S/No</th>
                    <th className="py-3 px-4">Vehicle Plate</th>
                    <th className="py-3 px-4">Technician</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cyan-900/30">
                  {entries.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-500">
                        No shift checklist entries found on record.
                      </td>
                    </tr>
                  ) : (
                    entries.map((entry) => (
                      <tr key={entry.id} className="hover:bg-cyan-950/20 transition-colors">
                        <td className="py-4 px-4 font-mono text-xs font-semibold text-white">
                          {entry.date} {entry.time ? `(${entry.time})` : ""}
                        </td>
                        <td className="py-4 px-4 text-xs font-bold text-cyan-300">{entry.station}</td>
                        <td className="py-4 px-4 text-xs font-mono text-slate-300">
                          {entry.scales_sno} {entry.scales_sno_two ? `& ${entry.scales_sno_two}` : ""}
                        </td>
                        <td className="py-4 px-4 text-xs font-mono font-bold text-slate-200">
                          {entry.vehicle_reg || "-"}
                        </td>
                        <td className="py-4 px-4 text-xs text-slate-300">{entry.technician_name}</td>
                        <td className="py-4 px-4">
                          <span
                            className={`inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full border ${
                              entry.status === "Approved"
                                ? "bg-emerald-500/10 text-emerald-300 border-emerald-500/20"
                                : "bg-amber-500/10 text-amber-300 border-amber-500/20"
                            }`}
                          >
                            {entry.status === "Approved" ? <CheckCircle2 size={14} /> : <Clock size={14} />}
                            {entry.status}
                          </span>
                        </td>
                        <td className="py-4 px-4 text-right">
                          <div className="flex justify-end gap-2">
                            {entry.status !== "Approved" && isDutyManagerOrAdmin && (
                              <button
                                onClick={async () => {
                                  const approverName = user?.username ? `${user.username} (${user.role})` : "Duty Manager";
                                  await approveMobileChecklistEntry(entry.id, approverName);
                                  setEntries((prev) =>
                                    prev.map((item) =>
                                      item.id === entry.id ? { ...item, status: "Approved", approved_by: approverName } : item
                                    )
                                  );
                                }}
                                className="inline-flex items-center gap-1 rounded bg-emerald-500 px-2.5 py-1 text-xs font-bold text-slate-950 hover:bg-emerald-400 transition"
                              >
                                Approve
                              </button>
                            )}
                            <button
                              onClick={() => {
                                alert(
                                  `Checklist Record:\n- Station: ${entry.station}\n- Date: ${entry.date}\n- Scales: ${entry.scales_sno} & ${entry.scales_sno_two || ""}\n- Vehicle: ${entry.vehicle_reg}\n- Status: ${entry.status}`
                                );
                              }}
                              className="inline-flex items-center gap-1 rounded border border-cyan-700 bg-cyan-950/40 px-2.5 py-1 text-xs font-bold text-cyan-300 hover:bg-cyan-500/20 transition"
                            >
                              Details
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 3: EQUIPMENT ISSUES LOG                                               */}
        {/* ========================================================================= */}
        {activeTab === "issues" && (
          <div className="rounded-xl border border-cyan-900/50 bg-[#0b2135]/60 p-6 shadow-xl backdrop-blur-md">
            <div className="flex items-center justify-between border-b border-cyan-950 pb-4 mb-5">
              <div>
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <Wrench className="text-cyan-400" size={18} />
                  Equipment Operational Maintenance & Fault Log
                </h2>
                <p className="text-xs text-slate-400">
                  Track equipment issues arising during mobile operations, assigned handlers, and resolution status.
                </p>
              </div>

              <button
                onClick={() => setIsIssueModalOpen(true)}
                className="flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400 transition"
              >
                <Plus size={16} />
                Log Equipment Issue
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm text-slate-300">
                <thead>
                  <tr className="border-b border-cyan-900/50 text-xs font-bold uppercase tracking-wider text-slate-400 bg-[#071827]">
                    <th className="py-3 px-4">Equipment</th>
                    <th className="py-3 px-4">Issue Description</th>
                    <th className="py-3 px-4">Reported</th>
                    <th className="py-3 px-4">Assigned Handler</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cyan-900/30">
                  {issues.map((iss) => (
                    <tr key={iss.id} className="hover:bg-cyan-950/20 transition-colors">
                      <td className="py-4 px-4 font-bold text-white text-xs">{iss.equipment_name}</td>
                      <td className="py-4 px-4 text-xs text-slate-300 max-w-xs">{iss.issue_description}</td>
                      <td className="py-4 px-4 text-xs font-mono text-slate-400">
                        {iss.reported_date} by {iss.reported_by}
                      </td>
                      <td className="py-4 px-4 text-xs font-semibold text-cyan-300">{iss.assigned_handler}</td>
                      <td className="py-4 px-4">
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full border ${
                            iss.status === "Resolved"
                              ? "bg-emerald-500/10 text-emerald-300 border-emerald-500/20"
                              : iss.status === "In Progress"
                              ? "bg-cyan-500/10 text-cyan-300 border-cyan-500/20"
                              : "bg-amber-500/10 text-amber-300 border-amber-500/20"
                          }`}
                        >
                          {iss.status}
                        </span>
                      </td>
                      <td className="py-4 px-4 text-right">
                        {iss.status !== "Resolved" && isDutyManagerOrAdmin && (
                          <button
                            onClick={async () => {
                              await updateEquipmentIssueStatus(iss.id, { status: "Resolved", resolution_notes: "Inspected and rectified by technician" });
                              setIssues((prev) =>
                                prev.map((item) => (item.id === iss.id ? { ...item, status: "Resolved" } : item))
                              );
                            }}
                            className="rounded bg-emerald-500/20 border border-emerald-500/40 px-2.5 py-1 text-xs font-bold text-emerald-300 hover:bg-emerald-500/30 transition"
                          >
                            Mark Resolved
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 4: SCALE DELIVERY NOTES                                               */}
        {/* ========================================================================= */}
        {activeTab === "deliveries" && (
          <div className="rounded-xl border border-cyan-900/50 bg-[#0b2135]/60 p-6 shadow-xl backdrop-blur-md">
            <div className="flex items-center justify-between border-b border-cyan-950 pb-4 mb-5">
              <div>
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <Package className="text-cyan-400" size={18} />
                  Mobile Weighing Scales Delivery Notes & Calibration Documents
                </h2>
                <p className="text-xs text-slate-400">
                  Archive of delivery vouchers, serial number registries, and initial calibration handover certificates.
                </p>
              </div>

              <button
                onClick={() => setIsDeliveryModalOpen(true)}
                className="flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400 transition"
              >
                <Plus size={16} />
                Upload / Record Delivery
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {deliveryNotes.map((del) => (
                <div key={del.id} className="rounded-xl border border-cyan-900/60 bg-[#071827] p-5 shadow-lg space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono uppercase text-slate-400">{del.delivery_date}</span>
                    <span className="rounded bg-cyan-500/10 px-2 py-0.5 text-[10px] font-bold text-cyan-300 border border-cyan-500/20">
                      {del.condition_state}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-white">{del.item_name}</h3>
                  <div className="text-xs text-slate-400 space-y-1">
                    <p>Serial Numbers: <span className="font-mono text-cyan-300">{del.serial_numbers}</span></p>
                    <p>Delivered by: <span className="text-slate-200">{del.delivered_by}</span></p>
                    <p>Received by: <span className="text-slate-200">{del.received_by}</span></p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Log Issue Modal */}
      {isIssueModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-2xl border border-cyan-900/60 bg-[#0b2135] p-6 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-white">Log Mobile Equipment Maintenance Issue</h3>
            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1">Equipment Name</label>
              <input
                type="text"
                value={newIssueEquipment}
                onChange={(e) => setNewIssueEquipment(e.target.value)}
                placeholder="e.g. 10m Load Scale Cable"
                className="w-full rounded-lg border border-cyan-800 bg-[#071827] px-3 py-2 text-xs text-white outline-none focus:border-cyan-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1">Issue Description</label>
              <textarea
                rows={3}
                value={newIssueDesc}
                onChange={(e) => setNewIssueDesc(e.target.value)}
                placeholder="Describe fault or maintenance requirement..."
                className="w-full rounded-lg border border-cyan-800 bg-[#071827] px-3 py-2 text-xs text-white outline-none focus:border-cyan-500"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Severity</label>
                <select
                  value={newIssueSeverity}
                  onChange={(e) => setNewIssueSeverity(e.target.value)}
                  className="w-full rounded-lg border border-cyan-800 bg-[#071827] px-3 py-2 text-xs text-white outline-none focus:border-cyan-500"
                >
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                  <option value="Critical">Critical</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Assigned Handler</label>
                <input
                  type="text"
                  value={newIssueHandler}
                  onChange={(e) => setNewIssueHandler(e.target.value)}
                  placeholder="Technician / Team"
                  className="w-full rounded-lg border border-cyan-800 bg-[#071827] px-3 py-2 text-xs text-white outline-none focus:border-cyan-500"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsIssueModalOpen(false)}
                className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-bold text-slate-300 hover:bg-slate-800 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (!newIssueEquipment || !newIssueDesc) {
                    alert("Please fill in equipment name and issue description.");
                    return;
                  }
                  const payload = {
                    equipment_name: newIssueEquipment,
                    issue_description: newIssueDesc,
                    reported_date: reportDate,
                    reported_by: user?.username || "Duty Manager",
                    status: "Pending",
                    severity: newIssueSeverity,
                    assigned_handler: newIssueHandler || "Unassigned",
                    resolution_notes: ""
                  };
                  const res = await createEquipmentIssue(payload);
                  if (res.issue) {
                    setIssues((prev) => [res.issue, ...prev]);
                    setIsIssueModalOpen(false);
                    setNewIssueEquipment("");
                    setNewIssueDesc("");
                    setNewIssueHandler("");
                  }
                }}
                className="rounded-lg bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400 transition"
              >
                Submit Issue
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Log Delivery Note Modal */}
      {isDeliveryModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-2xl border border-cyan-900/60 bg-[#0b2135] p-6 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-white">Record Scale Equipment Delivery Note</h3>
            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1">Item Name</label>
              <input
                type="text"
                value={newDelItem}
                onChange={(e) => setNewDelItem(e.target.value)}
                placeholder="e.g. WL 108 Wheel Load Scale 15-Ton"
                className="w-full rounded-lg border border-cyan-800 bg-[#071827] px-3 py-2 text-xs text-white outline-none focus:border-cyan-500"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Serial Numbers</label>
                <input
                  type="text"
                  value={newDelSerial}
                  onChange={(e) => setNewDelSerial(e.target.value)}
                  placeholder="e.g. 6451-A, 6451-B"
                  className="w-full rounded-lg border border-cyan-800 bg-[#071827] px-3 py-2 text-xs text-white outline-none focus:border-cyan-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Condition State</label>
                <input
                  type="text"
                  value={newDelCondition}
                  onChange={(e) => setNewDelCondition(e.target.value)}
                  placeholder="Brand New / Calibrated"
                  className="w-full rounded-lg border border-cyan-800 bg-[#071827] px-3 py-2 text-xs text-white outline-none focus:border-cyan-500"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Delivered By</label>
                <input
                  type="text"
                  value={newDelBy}
                  onChange={(e) => setNewDelBy(e.target.value)}
                  placeholder="Vendor / Agency"
                  className="w-full rounded-lg border border-cyan-800 bg-[#071827] px-3 py-2 text-xs text-white outline-none focus:border-cyan-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Received By</label>
                <input
                  type="text"
                  value={newDelReceivedBy}
                  onChange={(e) => setNewDelReceivedBy(e.target.value)}
                  placeholder="Technical Officer Name"
                  className="w-full rounded-lg border border-cyan-800 bg-[#071827] px-3 py-2 text-xs text-white outline-none focus:border-cyan-500"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsDeliveryModalOpen(false)}
                className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-bold text-slate-300 hover:bg-slate-800 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (!newDelItem || !newDelBy) {
                    alert("Please fill in item name and delivered by fields.");
                    return;
                  }
                  const payload = {
                    delivery_date: reportDate,
                    item_name: newDelItem,
                    serial_numbers: newDelSerial || "N/A",
                    condition_state: newDelCondition,
                    intended_purpose: newDelPurpose,
                    delivered_by: newDelBy,
                    received_by: newDelReceivedBy || user?.username || "Technical Officer",
                    pdf_url: "#"
                  };
                  const res = await createDeliveryNote(payload);
                  if (res.note) {
                    setDeliveryNotes((prev) => [res.note, ...prev]);
                    setIsDeliveryModalOpen(false);
                    setNewDelItem("");
                    setNewDelBy("");
                  }
                }}
                className="rounded-lg bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400 transition"
              >
                Save Delivery Note
              </button>
            </div>
          </div>
        </div>
      )}
    </ReportsLayout>
  );
}
