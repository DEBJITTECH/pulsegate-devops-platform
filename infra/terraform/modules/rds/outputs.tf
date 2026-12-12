output "db_endpoint" {
  value = aws_db_instance.postgres.endpoint
}

output "db_secret_arn" {
  value = aws_secretsmanager_secret.db_dsn.arn
}
