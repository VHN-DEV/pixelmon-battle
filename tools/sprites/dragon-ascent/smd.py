# Reads a Valve SMD model (skeleton + skinned triangles) and poses it: bones get extra local rotations, vertices follow by
# linear-blend skinning. The bind pose of these XY models is the straight "T-pose" body.
import numpy as np


def rot_xyz(rx, ry, rz):
    """SMD euler angles (radians), applied X then Y then Z: Rz @ Ry @ Rx."""
    cx, sx, cy, sy, cz, sz = np.cos(rx), np.sin(rx), np.cos(ry), np.sin(ry), np.cos(rz), np.sin(rz)
    Rx = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
    Ry = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    Rz = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    return Rz @ Ry @ Rx


def axis_angle(axis, angle):
    a = np.asarray(axis, float)
    a = a / np.linalg.norm(a)
    K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]])
    return np.eye(3) + np.sin(angle) * K + (1 - np.cos(angle)) * K @ K


class Model:
    def __init__(self, path):
        lines = open(path, encoding='latin-1').read().splitlines()
        i = 0
        self.names, self.parent, local = [], [], {}
        tris = {}
        while i < len(lines):
            head = lines[i].strip()
            if head == 'nodes':
                i += 1
                while lines[i].strip() != 'end':
                    p = lines[i].split('"')
                    self.names.append(p[1])
                    self.parent.append(int(p[2]))
                    i += 1
            elif head == 'skeleton':
                i += 1
                while lines[i].strip() != 'end':
                    p = lines[i].split()
                    if p[0] != 'time':
                        v = list(map(float, p[1:]))
                        local[int(p[0])] = (np.array(v[:3]), rot_xyz(*v[3:]))
                    i += 1
            elif head == 'triangles':
                i += 1
                while lines[i].strip() != 'end':
                    mat = lines[i].strip()
                    for k in range(3):
                        p = lines[i + 1 + k].split()
                        n = int(p[9]) if len(p) > 9 else 0
                        links = [(int(p[10 + 2 * j]), float(p[11 + 2 * j])) for j in range(n)] or [(int(p[0]), 1.0)]
                        tris.setdefault(mat, []).append((list(map(float, p[1:9])), links))
                    i += 4
            i += 1
        self.index = {n: k for k, n in enumerate(self.names)}
        nb = len(self.names)
        self.bind_t = np.array([local[k][0] for k in range(nb)])
        self.bind_r = np.array([local[k][1] for k in range(nb)])
        self.bind_world = self._world(self.bind_r)
        self.inv_bind = np.array([np.linalg.inv(m) for m in self.bind_world])
        # per material: positions, normals, uvs (one row per corner, 3 corners a triangle), and up to 4 bone links
        self.mats = {}
        for mat, corners in tris.items():
            data = np.array([c[0] for c in corners])
            bones = np.zeros((len(corners), 4), int)
            weights = np.zeros((len(corners), 4))
            for r, (_, links) in enumerate(corners):
                links = sorted(links, key=lambda l: -l[1])[:4]
                total = sum(w for _, w in links) or 1
                for j, (b, w) in enumerate(links):
                    bones[r, j], weights[r, j] = b, w / total
            self.mats[mat] = dict(pos=data[:, :3], nor=data[:, 3:6], uv=data[:, 6:8], bones=bones, weights=weights)

    def _world(self, rots, trans=None, turn=None):
        """turn: {bone index: 3x3 rotation in model space}: that bone's orientation is its bind one turned by it (its place
        still follows its parent), whatever its parents did; its children follow it as usual."""
        trans = self.bind_t if trans is None else trans
        world = np.zeros((len(self.names), 4, 4))
        for k in range(len(self.names)):
            m = np.eye(4)
            m[:3, :3], m[:3, 3] = rots[k], trans[k]
            world[k] = m if self.parent[k] < 0 else world[self.parent[k]] @ m
            if turn and k in turn:
                world[k][:3, :3] = turn[k] @ self.bind_world[k][:3, :3] @ self.bind_r[k].T @ rots[k]  # bind world, then its extra
        return world

    def pose(self, extra, root=None, turn=None):
        """extra: {bone name: 3x3 rotation applied in the bone's own frame}; turn: {bone name: 3x3 model-space rotation of the
        bone from its bind orientation} (to lay the body along a curve); root: 4x4 applied to everything (world placement).
        Returns {material: (positions, normals)} posed, and the bones' world matrices."""
        rots = self.bind_r.copy()
        for name, r in extra.items():
            if name in self.index:
                k = self.index[name]
                rots[k] = rots[k] @ r
        world = self._world(rots, turn={self.index[n]: q for n, q in (turn or {}).items() if n in self.index})
        if root is not None:
            world = np.einsum('ij,bjk->bik', root, world)
        skin = np.einsum('bij,bjk->bik', world, self.inv_bind)
        out = {}
        for mat, m in self.mats.items():
            M = np.einsum('vj,vjab->vab', m['weights'], skin[m['bones']])
            p = np.einsum('vab,vb->va', M[:, :3, :3], m['pos']) + M[:, :3, 3]
            n = np.einsum('vab,vb->va', M[:, :3, :3], m['nor'])
            n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
            out[mat] = (p, n)
        return out, world
