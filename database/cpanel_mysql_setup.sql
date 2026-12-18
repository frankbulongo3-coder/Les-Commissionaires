-- ============================================================
-- LES COMMISSIONAIRES — Namecheap cPanel MySQL Setup
-- Database: pamojashop_commissionaires
-- Compatible with phpMyAdmin / MySQL 5.7+ / MariaDB 10+
-- ============================================================

CREATE TABLE IF NOT EXISTS `lc_app_state` (
  `id` VARCHAR(64) NOT NULL,
  `state_json` LONGTEXT NOT NULL,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
