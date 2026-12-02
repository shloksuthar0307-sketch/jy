import os
from pathlib import Path
from django.core.management.base import BaseCommand
from django.conf import settings
from apps.quotations.models import QuoteAttachment

class Command(BaseCommand):
    help = "Delete files in media/quotation_attachments/ not referenced by any QuoteAttachment"

    def add_arguments(self, parser):
        parser.add_argument(
            '--dry-run',
            action='store_true',
            help='Report files that would be deleted without actually deleting them.'
        )

    def handle(self, *args, **options):
        dry_run = options.get('dry_run', False)
        media_root = Path(settings.MEDIA_ROOT)
        attachments_dir = media_root / 'quotation_attachments'

        if not attachments_dir.exists():
            self.stdout.write(self.style.SUCCESS("No quotation_attachments directory found."))
            return

        db_files = set(QuoteAttachment.objects.values_list('file', flat=True))
        db_filenames = {os.path.basename(f) for f in db_files if f}

        purged_count = 0
        total_size = 0

        for file_path in attachments_dir.iterdir():
            if file_path.is_file():
                if file_path.name not in db_filenames:
                    file_size = file_path.stat().st_size
                    if dry_run:
                        self.stdout.write(f"[DRY-RUN] Would delete orphan attachment: {file_path.name} ({file_size} bytes)")
                    else:
                        file_path.unlink()
                        self.stdout.write(f"Deleted orphan attachment: {file_path.name} ({file_size} bytes)")
                    purged_count += 1
                    total_size += file_size

        action = "Would delete" if dry_run else "Deleted"
        self.stdout.write(self.style.SUCCESS(f"{action} {purged_count} orphan file(s) ({total_size} bytes)."))
