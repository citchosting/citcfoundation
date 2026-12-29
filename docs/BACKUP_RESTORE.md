# Backup & Restore Guide

## Nightly Automated Backups
Schedule `scripts/backup.sh` via cron on the VPS (for example, 02:00 IST daily):

```cron
0 2 * * * cd /path/to/citcfoundation && ./scripts/backup.sh >> /var/log/citcf-backup.log 2>&1
```

- Backups are stored in `./backups/daily/` (kept 7 days) and `./backups/weekly/` (Sunday snapshots, kept 4 weeks).
- Copy `./backups/` off the VPS regularly (e.g., `rclone` or `rsync` to off-site storage).

## Restoring from Backup
1. Stop the `app` container if performing a full production restore, or test into a separate database first.
2. Run:
   ```bash
   ./scripts/restore.sh ./backups/daily/citcf_db_YYYYMMDD_HHMMSS.dump ./backups/daily/citcf_uploads_YYYYMMDD_HHMMSS.tar.gz
   ```
3. You must type `RESTORE CITC FOUNDATION` to confirm.
4. Restart `app` and verify `https://citcfoundation.com/api/v1/health`.
