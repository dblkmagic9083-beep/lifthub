"""One-time reviewed patch; keep the original patch in its immutable commit."""
from pathlib import Path
import subprocess
source = subprocess.check_output(['git','show','ac3b559d887605c764a0e7fb5d4d00522f5daa48:tools/review_fix_20261214.py'], text=True)
line = "edit(app,'return Safety.policy(S).estimates && LH.lifterComplete(S.settings.lifter)','return !Safety.held(S) && Safety.policy(S).estimates && LH.lifterComplete(S.settings.lifter)')"
assert source.count(line) == 1
source = source.replace(line, "assert 'return !Safety.held(S) && Safety.policy(S).estimates && LH.lifterComplete(S.settings.lifter)' in Path(app).read_text(), 'Review changed lifter gate'")
exec(compile(source, 'reviewed-web-patch-20261214', 'exec'))
