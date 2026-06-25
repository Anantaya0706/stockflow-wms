-- ================================================================
-- StockFlow WMS — Migration v2
-- วิธีใช้: Supabase Dashboard → SQL Editor → New query → วางทั้งหมด → Run
--
-- ทำ 3 อย่าง:
--   1) เพิ่มคอลัมน์ remark (หมายเหตุ) ในตาราง movements
--   2) อัปเดตฟังก์ชัน post_transaction() ให้รับวันที่ย้อนหลัง (p_ts) และหมายเหตุ (p_remark)
--   3) ลบข้อมูลตัวอย่าง (mock data) ทั้งหมดออกจากระบบ — ทำให้พร้อมกรอกข้อมูลจริง
--
-- ⚠️ ขั้นตอนที่ 3 จะลบสินค้า/คลังสินค้า/สต็อก/ประวัติรายการที่มีอยู่ทั้งหมดอย่างถาวร
--    ถ้ามีข้อมูลจริงที่บันทึกไปแล้วและต้องการเก็บไว้ ให้คอมเมนต์ปิด (เติม -- ข้างหน้า) ส่วนที่ 3 ก่อนรัน
-- ================================================================

-- ----------------------------------------------------------------
-- 1) เพิ่มคอลัมน์ remark
-- ----------------------------------------------------------------
ALTER TABLE movements ADD COLUMN IF NOT EXISTS remark TEXT;

-- ----------------------------------------------------------------
-- 2) อัปเดตฟังก์ชัน post_transaction — เพิ่ม p_ts (วันที่ทำรายการ) และ p_remark (หมายเหตุ)
-- ----------------------------------------------------------------
CREATE OR REPLACE FUNCTION post_transaction(
  p_type       TEXT,
  p_product_id TEXT,
  p_qty        INTEGER,
  p_from_wh    TEXT        DEFAULT NULL,
  p_to_wh      TEXT        DEFAULT NULL,
  p_partner    TEXT        DEFAULT NULL,
  p_reason_en  TEXT        DEFAULT NULL,
  p_reason_th  TEXT        DEFAULT NULL,
  p_doc_ref    TEXT        DEFAULT NULL,
  p_operator   TEXT        DEFAULT 'Admin',
  p_ts         TIMESTAMPTZ DEFAULT NULL,
  p_remark     TEXT        DEFAULT NULL
)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_prefix  TEXT;
  v_ref     TEXT;
  v_avail   INTEGER;
  v_ts      TIMESTAMPTZ := COALESCE(p_ts, NOW());
BEGIN
  v_prefix := CASE p_type
    WHEN 'INBOUND'  THEN 'GRN'
    WHEN 'OUTBOUND' THEN 'DO'
    WHEN 'TRANSFER' THEN 'TRF'
    WHEN 'DAMAGE'   THEN 'DMG'
    ELSE 'TXN'
  END;

  v_ref := v_prefix || '-26' || LPAD(
    ((EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT % 100000)::TEXT, 5, '0'
  );

  IF p_type IN ('OUTBOUND', 'DAMAGE', 'TRANSFER') THEN
    SELECT COALESCE(qty, 0) INTO v_avail
    FROM stock
    WHERE product_id = p_product_id AND warehouse_id = p_from_wh;

    IF v_avail < p_qty THEN
      RAISE EXCEPTION 'ยอดสต็อกไม่เพียงพอ: มีอยู่ % ลัง ต้องการ % ลัง',
                      COALESCE(v_avail, 0), p_qty;
    END IF;
  END IF;

  CASE p_type
    WHEN 'INBOUND' THEN
      INSERT INTO stock (product_id, warehouse_id, qty, updated_at)
      VALUES (p_product_id, p_to_wh, p_qty, NOW())
      ON CONFLICT (product_id, warehouse_id)
      DO UPDATE SET qty = stock.qty + EXCLUDED.qty, updated_at = NOW();

    WHEN 'OUTBOUND' THEN
      UPDATE stock SET qty = qty - p_qty, updated_at = NOW()
      WHERE product_id = p_product_id AND warehouse_id = p_from_wh;

    WHEN 'TRANSFER' THEN
      UPDATE stock SET qty = qty - p_qty, updated_at = NOW()
      WHERE product_id = p_product_id AND warehouse_id = p_from_wh;

      INSERT INTO stock (product_id, warehouse_id, qty, updated_at)
      VALUES (p_product_id, p_to_wh, p_qty, NOW())
      ON CONFLICT (product_id, warehouse_id)
      DO UPDATE SET qty = stock.qty + EXCLUDED.qty, updated_at = NOW();

    WHEN 'DAMAGE' THEN
      UPDATE stock SET qty = qty - p_qty, updated_at = NOW()
      WHERE product_id = p_product_id AND warehouse_id = p_from_wh;
  END CASE;

  INSERT INTO movements (
    id, type, product_id, qty,
    from_wh, to_wh, partner,
    reason_en, reason_th, doc_ref,
    operator, ts, remark
  )
  VALUES (
    v_ref, p_type, p_product_id, p_qty,
    p_from_wh, p_to_wh, p_partner,
    p_reason_en, p_reason_th, p_doc_ref,
    p_operator, v_ts, p_remark
  );

  RETURN v_ref;
END;
$$;

-- ----------------------------------------------------------------
-- 3) ลบข้อมูลตัวอย่าง (mock data) ทั้งหมด — เริ่มต้นใหม่ด้วยข้อมูลจริง
--    (ลบ movements/stock ก่อนเพราะมี foreign key อ้างถึง products/warehouses)
-- ----------------------------------------------------------------
TRUNCATE TABLE movements, stock, products, warehouses RESTART IDENTITY CASCADE;
