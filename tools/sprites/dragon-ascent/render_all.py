# Renders (and caches) every pose of the timeline, several at once.
import os
import sys
import time
from multiprocessing import Pool
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))  # its modules, also under python -I
import flight


def one(spec):
    flight.render_pose(flight.Path(), spec['head'], spec['arms'], spec['jaw'], spec['breathe'], spec['wave'])
    return spec['phase']


if __name__ == '__main__':
    t = time.time()
    specs = list({(round(f['head'], 2), f['arms'], round(f['jaw'], 2), round(f['breathe'], 3), f['wave']): f for f in flight.timeline(flight.Path())}.values())
    with Pool(int(sys.argv[1]) if len(sys.argv) > 1 else None) as pool:  # processes: all the cores by default
        for i, ph in enumerate(pool.imap_unordered(one, specs)):
            print(i + 1, '/', len(specs), ph, round(time.time() - t), 's', flush=True)
