import { pool } from '../config/db.js';

export const getRevenueReport = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;

    // Base query conditions
    let dateFilter = '';
    const params = [];
    let paramIndex = 1;

    if (startDate && endDate) {
      dateFilter = `WHERE a.appointment_date >= $${paramIndex} AND a.appointment_date <= $${paramIndex + 1}`;
      params.push(startDate, endDate);
      paramIndex += 2;
    } else if (startDate) {
      dateFilter = `WHERE a.appointment_date >= $${paramIndex}`;
      params.push(startDate);
      paramIndex += 1;
    } else if (endDate) {
      dateFilter = `WHERE a.appointment_date <= $${paramIndex}`;
      params.push(endDate);
    }

    // Query to get total revenue and by insurance
    const query = `
      SELECT 
        ip.insurance_name,
        COUNT(a.appointment_id) as appointment_count,
        SUM(a.amount_paid) as total_amount
      FROM appointment a
      INNER JOIN insurance_provider ip ON a.insurance_id = ip.insurance_id
      ${dateFilter}
      GROUP BY ip.insurance_id, ip.insurance_name
      ORDER BY total_amount DESC
    `;

    const result = await pool.query(query, params);

    // Calculate total revenue
    const totalRevenue = result.rows.reduce((sum, row) => {
      return sum + parseFloat(row.total_amount || 0);
    }, 0);

    // Format response
    const byInsurance = result.rows.map(row => ({
      insuranceName: row.insurance_name,
      totalAmount: parseFloat(row.total_amount || 0),
      appointmentCount: parseInt(row.appointment_count || 0)
    }));

    res.json({
      ok: true,
      report: {
        totalRevenue,
        byInsurance,
        period: {
          startDate: startDate || '2024-01-01',
          endDate: endDate || '2024-12-31'
        }
      }
    });

  } catch (error) {
    console.error("Revenue report error:", error);
    res.status(500).json({
      ok: false,
      error: error.message || "Error generating revenue report"
    });
  }
};

