/* ===================================================================
   StockFlow WMS — Reports (date-range summary + CSV export)
   =================================================================== */
function ReportsPage({ lang, onNav }) {
  const { state } = useWMS();
  const W = window.WMS;
  const T = (en, th) => lang === "th" ? th : en;

  const todayStr = () => new Date().toISOString().slice(0, 10);
  const daysAgoStr = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10); };
  const monthStartStr = () => { const d = new Date(); d.setDate(1); return d.toISOString().slice(0, 10); };

  const [dateFrom, setDateFrom] = uState(() => daysAgoStr(6));
  const [dateTo, setDateTo]     = uState(todayStr);
  const [preset, setPreset]     = uState("7d");

  function applyPreset(p) {
    setPreset(p);
    if (p === "today")  { setDateFrom(todayStr()); setDateTo(todayStr()); }
    else if (p === "7d")   { setDateFrom(daysAgoStr(6)); setDateTo(todayStr()); }
    else if (p === "30d")  { setDateFrom(daysAgoStr(29)); setDateTo(todayStr()); }
    else if (p === "month"){ setDateFrom(monthStartStr()); setDateTo(todayStr()); }
    else if (p === "all")  { setDateFrom(""); setDateTo(""); }
  }

  const filtered = state.movements.filter((m) => {
    const day = m.ts.slice(0, 10);
    if (dateFrom && day < dateFrom) return false;
    if (dateTo && day > dateTo) return false;
    return true;
  });

  const sumQty = (type) => filtered.filter((m) => m.type === type).reduce((a, m) => a + m.qty, 0);
  const sumVal = (type) => filtered.filter((m) => m.type === type).reduce((a, m) => {
    const p = W.prodById[m.productId];
    return a + (p ? m.qty * p.price * p.count : 0);
  }, 0);

  const inboundQty = sumQty("INBOUND"),  inboundVal = sumVal("INBOUND");
  const outboundQty = sumQty("OUTBOUND"), outboundVal = sumVal("OUTBOUND");
  const transferQty = sumQty("TRANSFER");
  const damageQty = sumQty("DAMAGE"),    damageVal = sumVal("DAMAGE");
  const net = inboundQty - outboundQty - damageQty;

  const byDay = {};
  filtered.forEach((m) => {
    const day = m.ts.slice(0, 10);
    if (!byDay[day]) byDay[day] = { day, inb: 0, out: 0, trf: 0, dmg: 0, count: 0 };
    byDay[day].count++;
    if (m.type === "INBOUND") byDay[day].inb += m.qty;
    else if (m.type === "OUTBOUND") byDay[day].out += m.qty;
    else if (m.type === "TRANSFER") byDay[day].trf += m.qty;
    else if (m.type === "DAMAGE") byDay[day].dmg += m.qty;
  });
  const dailyRows = Object.values(byDay).sort((a, b) => b.day.localeCompare(a.day));

  const rangeLabel = dateFrom && dateTo
    ? (dateFrom === dateTo ? dateFrom : `${dateFrom} → ${dateTo}`)
    : T("All time", "ทั้งหมด");

  const PRESETS = [
    ["today", T("Today", "วันนี้")],
    ["7d", T("Last 7 days", "7 วันล่าสุด")],
    ["30d", T("Last 30 days", "30 วันล่าสุด")],
    ["month", T("This month", "เดือนนี้")],
    ["all", T("All time", "ทั้งหมด")],
  ];

  return React.createElement("div", { className: "page" },
    React.createElement("div", { className: "page-head" },
      React.createElement("div", null,
        React.createElement("div", { className: "page-title" }, T("Reports", "รายงาน")),
        React.createElement("div", { className: "page-sub" }, T("Inbound / outbound summary by date range", "สรุปรายการรับเข้า–จัดส่งตามช่วงวันที่"))),
      React.createElement("div", { className: "spacer" }),
      React.createElement("button", {
        className: "btn sm",
        onClick: () => downloadCSV(`report_${dateFrom || "all"}_${dateTo || "all"}.csv`, movementsToCSV(filtered, lang)),
      }, React.createElement(Icon, { name: "download", size: 15 }), T("Export CSV", "ส่งออก CSV"))),

    React.createElement("div", { className: "card", style: { marginBottom: 16 } },
      React.createElement("div", { style: { display: "flex", alignItems: "center", gap: 14, padding: "12px 16px", flexWrap: "wrap" } },
        React.createElement("div", { className: "seg" },
          PRESETS.map(([k, lab]) => React.createElement("button", { key: k, className: preset === k ? "on" : "", onClick: () => applyPreset(k) }, lab))),
        React.createElement("div", { style: { display: "flex", alignItems: "center", gap: 6 } },
          React.createElement(Icon, { name: "calendar", size: 14, style: { color: "var(--ink-3)" } }),
          React.createElement("input", { className: "input", type: "date", style: { width: 130 }, value: dateFrom, max: dateTo || todayStr(),
            onChange: (e) => { setDateFrom(e.target.value); setPreset("custom"); } }),
          React.createElement("span", { style: { color: "var(--ink-3)", fontSize: 12 } }, "–"),
          React.createElement("input", { className: "input", type: "date", style: { width: 130 }, value: dateTo, min: dateFrom || undefined, max: todayStr(),
            onChange: (e) => { setDateTo(e.target.value); setPreset("custom"); } })),
        React.createElement("div", { className: "spacer" }),
        React.createElement("span", { style: { fontSize: 12.5, color: "var(--ink-3)" } },
          filtered.length + " " + T("transactions", "รายการ") + " · " + rangeLabel))),

    React.createElement("div", { className: "grid", style: { gridTemplateColumns: "repeat(5, 1fr)", marginBottom: 16 } },
      React.createElement(KPI, { icon: "inbound", iconBg: "var(--pos-bg)", iconColor: "var(--pos)", label: T("Inbound", "รับเข้า"), value: inboundQty, unit: T("ctn", "ลัง"), foot: W.baht(inboundVal) }),
      React.createElement(KPI, { icon: "outbound", iconBg: "var(--neg-bg)", iconColor: "var(--neg)", label: T("Outbound", "จัดส่ง"), value: outboundQty, unit: T("ctn", "ลัง"), foot: W.baht(outboundVal) }),
      React.createElement(KPI, { icon: "transfer", iconBg: "var(--move-bg)", iconColor: "var(--move)", label: T("Transferred", "โอนคลัง"), value: transferQty, unit: T("ctn", "ลัง"), animate: false, foot: T("between warehouses", "ระหว่างคลัง") }),
      React.createElement(KPI, { icon: "damage", iconBg: "var(--warn-bg)", iconColor: "oklch(0.6 0.14 70)", label: T("Damaged", "เสียหาย"), value: damageQty, unit: T("ctn", "ลัง"), foot: W.baht(damageVal) }),
      React.createElement(KPI, { icon: "layers", iconBg: "var(--accent-soft)", iconColor: "var(--accent)", label: T("Net change", "เปลี่ยนแปลงสุทธิ"), value: net, unit: T("ctn", "ลัง"), animate: false, foot: T("in − out − damage", "รับเข้า − จัดส่ง − เสียหาย") })),

    React.createElement("div", { className: "card", style: { marginBottom: 16 } },
      React.createElement("div", { className: "card-head" },
        React.createElement(Icon, { name: "activity", size: 15, style: { color: "var(--ink-3)" } }),
        React.createElement("h3", null, T("Daily Breakdown", "สรุปรายวัน"))),
      dailyRows.length === 0
        ? React.createElement("div", { className: "empty", style: { padding: "24px 20px" } }, T("No transactions in this range.", "ไม่พบรายการในช่วงนี้"))
        : React.createElement("div", { className: "tbl-wrap" },
            React.createElement("table", { className: "tbl" },
              React.createElement("thead", null, React.createElement("tr", null,
                React.createElement("th", null, T("Date", "วันที่")),
                React.createElement("th", { className: "r" }, T("Inbound", "รับเข้า")),
                React.createElement("th", { className: "r" }, T("Outbound", "จัดส่ง")),
                React.createElement("th", { className: "r" }, T("Transfer", "โอนคลัง")),
                React.createElement("th", { className: "r" }, T("Damage", "เสียหาย")),
                React.createElement("th", { className: "r" }, T("Net", "สุทธิ")),
                React.createElement("th", { className: "r" }, T("Txns", "รายการ")))),
              React.createElement("tbody", null,
                dailyRows.map((d) => React.createElement("tr", { key: d.day },
                  React.createElement("td", { className: "mono cell-strong" }, d.day),
                  React.createElement("td", { className: "r mono", style: { color: "var(--pos)" } }, "+" + W.fmt(d.inb)),
                  React.createElement("td", { className: "r mono", style: { color: "var(--neg)" } }, "−" + W.fmt(d.out)),
                  React.createElement("td", { className: "r mono", style: { color: "var(--move)" } }, W.fmt(d.trf)),
                  React.createElement("td", { className: "r mono", style: { color: "oklch(0.6 0.14 70)" } }, W.fmt(d.dmg)),
                  React.createElement("td", { className: "r mono cell-strong" }, W.fmt(d.inb - d.out - d.dmg)),
                  React.createElement("td", { className: "r" }, d.count))))))),

    React.createElement("div", { className: "card" },
      React.createElement("div", { className: "card-head" }, React.createElement("h3", null, T("Transactions in range", "รายการในช่วงนี้"))),
      React.createElement(MovementTable, { rows: filtered.slice(0, 200), lang, onNav }))
  );
}

Object.assign(window, { ReportsPage });
