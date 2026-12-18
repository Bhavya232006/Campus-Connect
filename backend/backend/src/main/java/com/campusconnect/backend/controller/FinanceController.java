package com.campusconnect.backend.controller;

import java.util.List;
import java.util.Map;

import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/finance")
public class FinanceController {

    private final NamedParameterJdbcTemplate jdbc;

    public FinanceController(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @GetMapping("/payment-modes")
    public List<Map<String, Object>> getPaymentModes() {
        String sql = """
            SELECT
                id,
                mode_type,
                name,
                account_details,
                is_active,
                created_at
            FROM payment_modes
            WHERE is_active = true
            ORDER BY created_at DESC
            """;

        return jdbc.queryForList(sql, Map.of());
    }

    @GetMapping("/pending-fees")
    public List<Map<String, Object>> getPendingFees() {
        String sql = """
            SELECT
                f.id,
                f.student_id,
                f.fee_type,
                f.amount,
                f.due_date,
                f.paid_amount,
                f.status,
                f.created_at,
                p.full_name as student_name,
                p.email as student_email,
                p.student_id as student_code,
                p.department,
                p.year,
                (f.amount - f.paid_amount) as pending_amount
            FROM fees f
            LEFT JOIN profiles p ON f.student_id = p.id
            WHERE f.status IN ('pending', 'partial', 'overdue')
            ORDER BY f.due_date ASC
            """;

        return jdbc.queryForList(sql, Map.of());
    }

    @GetMapping("/fee-stats")
    public Map<String, Object> getFeeStats() {
        String sql = """
            SELECT
                SUM(amount) as total_amount,
                SUM(paid_amount) as total_paid,
                COUNT(CASE WHEN status != 'paid' THEN 1 END) as pending_count,
                COUNT(CASE WHEN status = 'overdue' THEN 1 END) as overdue_count
            FROM fees
            """;

        Map<String, Object> result = jdbc.queryForMap(sql, Map.of());
        double totalAmount = ((Number) result.get("total_amount")).doubleValue();
        double totalPaid = ((Number) result.get("total_paid")).doubleValue();

        result.put("total_pending", totalAmount - totalPaid);
        return result;
    }
}
