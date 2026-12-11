from pathlib import Path
import runpy
assert Path('docs/SAFETY_IMPLEMENTATION.md').exists(), 'The verified initial safety source must be present'
runpy.run_path('tools/finalize_safety_source.py', run_name='__main__')
