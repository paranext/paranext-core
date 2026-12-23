# Mercurial extension for Windows. See c-sharp/ParatextUtils/UnicodeFolderHgRunner.cs.
"""keep working with the short path given, instead of the long path it stands for"""

import os


def _absolute(path, *args, **kwargs):
    return os.path.abspath(path)


# Mercurial resolves the repository path with realpath. That would turn a short path back into the
# long one, whose letters Mercurial cannot read. Applies to the whole command, so a junction or
# symbolic link in a path is not followed in a run where a path was shortened.
os.path.realpath = _absolute
