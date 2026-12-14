"""One-time verified source repair. CI configuration is applied separately by the owner connection."""
import subprocess
source = subprocess.check_output(['git','show','fe9706e5908d3968376c32dae19dc14fcef03d06:tools/review_fix_20261214.py'], text=True)
exec(compile(source, 'reviewed-web-patch-20261214', 'exec'))
# The maintenance job runs all six browser suites explicitly. Do not have its token rewrite workflows.
subprocess.run(['git','restore','--source=HEAD','--staged','--worktree','.github/workflows/safety-candidate.yml'], check=True)
