/* ===================================================================
   StockFlow WMS — Warehouses (master data) list + add/edit/delete
   =================================================================== */
function WhFormField({ id, label, required, children, hint, errors }) {
  return React.createElement("div", { style: { display: "flex", flexDirection: "column", gap: 5 } },
    React.createElement("label", { style: { fontSize: 12, fontWeight: 600, color: "var(--ink-2)" } },
      label, required && React.createElement("span", { style: { color: "var(--neg)", marginLeft: 2 } }, "*")),
    children,
    errors && errors[id] && React.createElement("span", { style: { fontSize: 11, color: "var(--neg)" } }, errors[id]),
    hint && !(errors && errors[id]) && React.createElement("span", { style: { fontSize: 11, color: "var(--ink-3)" } }, hint));
}

/* ══════════════════════════════════════════════════════════════════
   WarehouseFormModal — Add (existing=null) หรือ Edit (existing=warehouse)
   ══════════════════════════════════════════════════════════════════ */
function WarehouseFormModal({ lang, onClose, onSaved, existing }) {
  const { addWarehouse, editWarehouse, pushToast } = useWMS();
  const isEdit = existing != null;
  const T = (en, th) => lang === "th" ? th : en;

  const [saving, setSaving] = uState(false);
  const [form, setForm] = uState(() => isEdit ? {
    code: existing.code || "",
    name: existing.name || "", nameTh: existing.nameTh || "",
    city: existing.city || "", cityTh: existing.cityTh || "",
    region: existing.region || "",
    capacity: String(existing.cap || 0),
  } : {
    code: "", name: "", nameTh: "", city: "", cityTh: "", region: "", capacity: "1000",
  });
  const [errors, setErrors] = uState({});

  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }));

  function validate() {
    const e = {};
    if (!form.code.trim()) e.code = T("Required", "จำเป็น");
    if (!form.name.trim() && !form.nameTh.trim()) e.name = T("At least one name required", "ต้องกรอกชื่ออย่างน้อย 1 ภาษา");
    if (!form.city.trim() && !form.cityTh.trim()) e.city = T("Required", "จำเป็น");
    if (isNaN(parseInt(form.capacity)) || parseInt(form.capacity) < 0) e.capacity = T("Enter valid capacity", "กรุณากรอกความจุ");
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function handleSave() {
    if (!validate()) return;
    setSaving(true);
    try {
      if (isEdit) {
        await editWarehouse(existing.id, form);
        pushToast({ kind: "INBOUND", icon: "check", title: T("Warehouse updated", "อัปเดตคลังแล้ว"), msg: existing.code });
      } else {
        await addWarehouse(form);
        pushToast({ kind: "INBOUND", icon: "check", title: T("Warehouse added", "เพิ่มคลังแล้ว"), msg: form.code.trim().toUpperCase() });
      }
      onSaved();
      onClose();
    } catch (err) {
      pushToast({ kind: "DAMAGE", icon: "damage", title: "Error", msg: err.message });
    } finally {
      setSaving(false);
    }
  }

  function inp(k, placeholder, type, readOnly) {
    return React.createElement("input", {
      className: "select",
      style: { width: "100%", border: errors[k] ? "1.5px solid var(--neg)" : "", background: readOnly ? "var(--surface-2)" : "" },
      type: type || "text", placeholder, value: form[k],
      onChange: readOnly ? undefined : set(k),
      readOnly: !!readOnly,
    });
  }

  const overlay = { position: "fixed", inset: 0, background: "oklch(0 0 0 / 0.45)", display: "grid", placeItems: "center", zIndex: 999, padding: 20 };
  const modal   = { background: "var(--surface)", borderRadius: 16, boxShadow: "0 24px 64px oklch(0 0 0 / 0.22)", width: "100%", maxWidth: 560, maxHeight: "90vh", overflow: "auto", display: "flex", flexDirection: "column" };
  const secHd   = { fontSize: 11, fontWeight: 700, color: "var(--ink-3)", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 12 };

  return React.createElement("div", { style: overlay, onClick: (e) => e.target === e.currentTarget && onClose() },
    React.createElement("div", { style: modal },

      React.createElement("div", { style: { display: "flex", alignItems: "center", gap: 12, padding: "18px 24px", borderBottom: "1px solid var(--line)" } },
        React.createElement("div", { style: { width: 36, height: 36, borderRadius: 10, background: isEdit ? "oklch(0.93 0.04 240)" : "var(--accent-soft)", display: "grid", placeItems: "center", color: isEdit ? "oklch(0.45 0.12 240)" : "var(--accent)" } },
          React.createElement(Icon, { name: isEdit ? "edit" : "warehouse", size: 18 })),
        React.createElement("div", null,
          React.createElement("div", { style: { fontWeight: 700, fontSize: 15 } }, isEdit ? T("Edit Warehouse", "แก้ไขคลังสินค้า") : T("Add New Warehouse", "เพิ่มคลังสินค้าใหม่")),
          React.createElement("div", { style: { fontSize: 12, color: "var(--ink-3)" } }, isEdit ? existing.code : T("Fill in the details below", "กรอกข้อมูลคลังด้านล่าง"))),
        React.createElement("div", { style: { marginLeft: "auto" } },
          React.createElement("button", { className: "btn sm ghost", onClick: onClose },
            React.createElement(Icon, { name: "x", size: 16 })))),

      React.createElement("div", { style: { padding: "20px 24px", display: "flex", flexDirection: "column", gap: 20 } },

        React.createElement("div", null,
          React.createElement("div", { style: secHd }, T("Basic Info", "ข้อมูลพื้นฐาน")),
          React.createElement("div", { style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 } },
            React.createElement(WhFormField, { id: "code", label: T("Warehouse code", "รหัสคลัง"), required: true, errors, hint: "เช่น WH06" },
              inp("code", "WH06", "text", isEdit)),
            React.createElement(WhFormField, { id: "region", label: T("Region", "ภูมิภาค"), errors },
              inp("region", "เช่น Central, North")),
            React.createElement(WhFormField, { id: "name", label: T("Warehouse name (EN)", "ชื่อคลัง (อังกฤษ)"), required: true, errors },
              inp("name", "Rayong Hub")),
            React.createElement(WhFormField, { id: "nameTh", label: "ชื่อคลัง (ไทย)", errors },
              inp("nameTh", "คลังสินค้าระยอง")),
            React.createElement(WhFormField, { id: "city", label: T("City (EN)", "เมือง (อังกฤษ)"), required: true, errors },
              inp("city", "Rayong")),
            React.createElement(WhFormField, { id: "cityTh", label: "เมือง (ไทย)", errors },
              inp("cityTh", "ระยอง")),
            React.createElement(WhFormField, { id: "capacity", label: T("Capacity (ctn)", "ความจุ (ลัง)"), required: true, errors },
              inp("capacity", "1000", "number"))))),

      React.createElement("div", { style: { display: "flex", justifyContent: "flex-end", gap: 10, padding: "16px 24px", borderTop: "1px solid var(--line)", background: "var(--surface-2)" } },
        React.createElement("button", { className: "btn ghost", onClick: onClose, disabled: saving },
          T("Cancel", "ยกเลิก")),
        React.createElement("button", { className: "btn primary", onClick: handleSave, disabled: saving, style: { minWidth: 130 } },
          saving ? T("Saving…", "กำลังบันทึก…")
                 : T(isEdit ? "Save Changes" : "Save Warehouse", isEdit ? "บันทึกการแก้ไข" : "บันทึกคลังสินค้า")))
    )
  );
}

/* ── แถวคลังสินค้าในตาราง (แยกออกมาเพื่อให้โครงสร้างไม่ลึกเกินไป) ── */
function WarehouseRow({ w, lang, total, confirmId, deleting, onEdit, onDeleteClick, onCancelDelete, onConfirmDelete }) {
  const T = (en, th) => lang === "th" ? th : en;
  const util = w.cap ? Math.round((total / w.cap) * 100) : 0;

  let actions;
  if (confirmId === w.id) {
    actions = React.createElement("div", { style: { display: "flex", alignItems: "center", gap: 6, justifyContent: "center" } },
      React.createElement("span", { style: { fontSize: 11.5, color: "var(--neg)", fontWeight: 600 } }, T("Delete?", "ลบ?")),
      React.createElement("button", { className: "btn sm", onClick: onCancelDelete, disabled: deleting }, T("No", "ไม่")),
      React.createElement("button", {
        className: "btn sm", style: { background: "var(--neg)", color: "#fff", borderColor: "var(--neg)" },
        onClick: onConfirmDelete, disabled: deleting,
      }, deleting ? "…" : T("Yes, delete", "ยืนยัน")));
  } else {
    actions = React.createElement("div", { style: { display: "flex", gap: 6, justifyContent: "center" } },
      React.createElement("button", { className: "btn sm ghost", onClick: onEdit },
        React.createElement(Icon, { name: "edit", size: 13 })),
      React.createElement("button", { className: "btn sm ghost", style: { color: "var(--neg)" }, onClick: onDeleteClick },
        React.createElement(Icon, { name: "trash", size: 13 })));
  }

  return React.createElement("tr", null,
    React.createElement("td", null, React.createElement("span", { className: "tag" }, w.code)),
    React.createElement("td", null, React.createElement("div", { className: "cell-strong" }, lang === "th" ? (w.nameTh || w.name) : w.name)),
    React.createElement("td", null, lang === "th" ? (w.cityTh || w.city) : w.city),
    React.createElement("td", null, w.region || "—"),
    React.createElement("td", { className: "r mono cell-strong" }, window.WMS.fmt(total)),
    React.createElement("td", { className: "r mono" }, window.WMS.fmt(w.cap) + " (" + util + "%)"),
    React.createElement("td", { className: "c" }, actions));
}

/* ══════════════════════════════════════════════════════════════════
   WAREHOUSES PAGE
   ══════════════════════════════════════════════════════════════════ */
function Warehouses({ lang, onNav }) {
  const { warehouses, selectors, deleteWarehouse, pushToast } = useWMS();
  const T = (en, th) => lang === "th" ? th : en;
  const [showForm, setShowForm]   = uState(null);  // null = closed, true = add, object = edit existing
  const [confirmId, setConfirmId] = uState(null);
  const [deleting, setDeleting]   = uState(false);

  async function handleDeleteClick(w) {
    const stock = selectors.totalForWarehouse(w.id);
    if (stock > 0) {
      pushToast({ kind: "DAMAGE", icon: "damage", title: T("Cannot delete", "ลบไม่ได้"),
        msg: T(`${w.code} still has ${stock} cartons of stock — transfer or clear it first.`, `${w.code} ยังมีสต็อก ${stock} ลัง — โอนหรือเคลียร์สต็อกก่อนลบ`) });
      return;
    }
    setConfirmId(w.id);
  }

  async function handleConfirmDelete(w) {
    setDeleting(true);
    try {
      await deleteWarehouse(w.id);
      pushToast({ kind: "DAMAGE", icon: "damage", title: T("Warehouse deleted", "ลบคลังแล้ว"), msg: w.code });
      setConfirmId(null);
    } catch (err) {
      pushToast({ kind: "DAMAGE", icon: "damage", title: "Error", msg: T("This warehouse has transaction history and can't be deleted.", "คลังนี้มีประวัติการทำรายการ ลบไม่ได้") });
      setConfirmId(null);
    } finally {
      setDeleting(false);
    }
  }

  return React.createElement("div", { className: "page" },
    (showForm !== null) && React.createElement(WarehouseFormModal, {
      lang, existing: showForm === true ? null : showForm,
      onClose: () => setShowForm(null),
      onSaved: () => {},
    }),

    React.createElement("div", { className: "page-head" },
      React.createElement("div", null,
        React.createElement("div", { className: "page-title" }, T("Warehouses", "คลังสินค้า")),
        React.createElement("div", { className: "page-sub" }, warehouses.length + " " + T("locations", "คลัง"))),
      React.createElement("div", { className: "spacer" }),
      React.createElement("button", { className: "btn primary", onClick: () => setShowForm(true) },
        React.createElement(Icon, { name: "plus", size: 16 }),
        T("Add Warehouse", "เพิ่มคลังสินค้า"))),

    warehouses.length === 0
      ? React.createElement("div", { className: "card empty", style: { padding: "48px 20px", textAlign: "center" } },
          React.createElement(Icon, { name: "warehouse", size: 28, style: { color: "var(--ink-soft)", marginBottom: 10 } }),
          React.createElement("div", { style: { fontSize: 14, fontWeight: 600, marginBottom: 4 } }, T("No warehouses yet", "ยังไม่มีคลังสินค้า")),
          React.createElement("div", { style: { fontSize: 12.5, color: "var(--ink-3)" } }, T("Add your first warehouse to start tracking stock.", "เพิ่มคลังสินค้าแห่งแรกเพื่อเริ่มบันทึกสต็อก")))
      : React.createElement("div", { className: "card" },
          React.createElement("div", { className: "tbl-wrap" },
            React.createElement("table", { className: "tbl" },
              React.createElement("thead", null, React.createElement("tr", null,
                React.createElement("th", null, T("Code", "รหัส")),
                React.createElement("th", null, T("Name", "ชื่อคลัง")),
                React.createElement("th", null, T("City", "เมือง")),
                React.createElement("th", null, T("Region", "ภูมิภาค")),
                React.createElement("th", { className: "r" }, T("On hand", "คงเหลือ")),
                React.createElement("th", { className: "r" }, T("Capacity", "ความจุ")),
                React.createElement("th", { className: "c" }, T("Actions", "จัดการ")))),
              React.createElement("tbody", null,
                warehouses.map((w) => React.createElement(WarehouseRow, {
                  key: w.id, w, lang,
                  total: selectors.totalForWarehouse(w.id),
                  confirmId, deleting,
                  onEdit: () => setShowForm(w),
                  onDeleteClick: () => handleDeleteClick(w),
                  onCancelDelete: () => setConfirmId(null),
                  onConfirmDelete: () => handleConfirmDelete(w),
                })))))));
}

Object.assign(window, { Warehouses, WarehouseFormModal });
