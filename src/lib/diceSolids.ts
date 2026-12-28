export interface DieSolid {
  sides: number
  vertices: Array<[number, number, number]>
  faces: number[][]
  faceValues: number[]
}

function normalize(v: [number, number, number]): [number, number, number] {
  const mag = Math.hypot(v[0], v[1], v[2]) || 1
  return [v[0] / mag, v[1] / mag, v[2] / mag]
}

function scale(vertices: Array<[number, number, number]>, size: number): Array<[number, number, number]> {
  return vertices.map((vertex) => {
    const n = normalize(vertex)
    return [n[0] * size, n[1] * size, n[2] * size]
  })
}

function faceNormal(vertices: Array<[number, number, number]>, face: number[]): [number, number, number] {
  const a = vertices[face[0]]
  const b = vertices[face[1]]
  const c = vertices[face[2]]
  const ab: [number, number, number] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
  const ac: [number, number, number] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
  return normalize([
    ab[1] * ac[2] - ab[2] * ac[1],
    ab[2] * ac[0] - ab[0] * ac[2],
    ab[0] * ac[1] - ab[1] * ac[0],
  ])
}

function orientFaces(vertices: Array<[number, number, number]>, faces: number[][]): number[][] {
  return faces.map((face) => {
    const normal = faceNormal(vertices, face)
    const center = face.reduce((sum, index) => {
      sum[0] += vertices[index][0]
      sum[1] += vertices[index][1]
      sum[2] += vertices[index][2]
      return sum
    }, [0, 0, 0] as [number, number, number])
    const outward = normal[0] * center[0] + normal[1] * center[1] + normal[2] * center[2]
    return outward >= 0 ? face : [...face].reverse()
  })
}

function tetrahedron(): DieSolid {
  const vertices = scale([[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]], 0.78)
  const faces = orientFaces(vertices, [
    [0, 1, 2],
    [0, 3, 1],
    [0, 2, 3],
    [1, 3, 2],
  ])
  return { sides: 4, vertices, faces, faceValues: [1, 2, 3, 4] }
}

function cube(): DieSolid {
  const s = 0.48
  const vertices: Array<[number, number, number]> = [
    [-s, -s, -s], [s, -s, -s], [s, s, -s], [-s, s, -s],
    [-s, -s, s], [s, -s, s], [s, s, s], [-s, s, s],
  ]
  const faces = orientFaces(vertices, [
    [3, 2, 6, 7],
    [0, 4, 5, 1],
    [4, 7, 6, 5],
    [0, 1, 2, 3],
    [1, 5, 6, 2],
    [0, 3, 7, 4],
  ])
  return { sides: 6, vertices, faces, faceValues: [1, 6, 2, 5, 3, 4] }
}

function octahedron(): DieSolid {
  const vertices = scale([[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], 0.78)
  const faces = orientFaces(vertices, [
    [2, 0, 4], [2, 4, 1], [2, 1, 5], [2, 5, 0],
    [3, 4, 0], [3, 1, 4], [3, 5, 1], [3, 0, 5],
  ])
  return { sides: 8, vertices, faces, faceValues: [1, 2, 3, 4, 5, 6, 7, 8] }
}

function d10Solid(percentile: boolean): DieSolid {
  const vertices: Array<[number, number, number]> = [[0, 0.78, 0], [0, -0.78, 0]]
  for (let i = 0; i < 5; i += 1) {
    const angle = (i / 5) * Math.PI * 2
    vertices.push([Math.cos(angle) * 0.62, 0.18, Math.sin(angle) * 0.62])
  }
  for (let i = 0; i < 5; i += 1) {
    const angle = ((i + 0.5) / 5) * Math.PI * 2
    vertices.push([Math.cos(angle) * 0.62, -0.18, Math.sin(angle) * 0.62])
  }
  const faces: number[][] = []
  for (let i = 0; i < 5; i += 1) {
    const upper = 2 + i
    const nextUpper = 2 + ((i + 1) % 5)
    const lower = 7 + i
    faces.push([0, upper, lower, nextUpper])
    faces.push([1, nextUpper, lower, upper])
  }
  const faceValues = percentile
    ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]
    : [10, 1, 2, 3, 4, 5, 6, 7, 8, 9]
  return { sides: percentile ? 100 : 10, vertices, faces: orientFaces(vertices, faces), faceValues }
}

function dodecahedron(): DieSolid {
  const phi = (1 + Math.sqrt(5)) / 2
  const raw: Array<[number, number, number]> = []
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) raw.push([x, y, z])
  for (const y of [-1 / phi, 1 / phi]) for (const z of [-phi, phi]) raw.push([0, y, z])
  for (const x of [-1 / phi, 1 / phi]) for (const y of [-phi, phi]) raw.push([x, y, 0])
  for (const x of [-phi, phi]) for (const z of [-1 / phi, 1 / phi]) raw.push([x, 0, z])
  const vertices = scale(raw, 0.74)
  const faces = hullFaces(vertices, 5)
  return { sides: 12, vertices, faces, faceValues: faces.map((_, index) => index + 1) }
}

function icosahedron(): DieSolid {
  const phi = (1 + Math.sqrt(5)) / 2
  const raw: Array<[number, number, number]> = []
  for (const y of [-1, 1]) for (const z of [-phi, phi]) raw.push([0, y, z])
  for (const x of [-1, 1]) for (const y of [-phi, phi]) raw.push([x, y, 0])
  for (const x of [-phi, phi]) for (const z of [-1, 1]) raw.push([x, 0, z])
  const vertices = scale(raw, 0.78)
  const faces = hullFaces(vertices, 3)
  return { sides: 20, vertices, faces, faceValues: faces.map((_, index) => index + 1) }
}

function hullFaces(vertices: Array<[number, number, number]>, sidesPerFace: number): number[][] {
  const triangles: number[][] = []
  for (let i = 0; i < vertices.length; i += 1) {
    for (let j = i + 1; j < vertices.length; j += 1) {
      for (let k = j + 1; k < vertices.length; k += 1) {
        const normal = faceNormal(vertices, [i, j, k])
        if (Math.hypot(normal[0], normal[1], normal[2]) < 0.2) continue
        let pos = 0
        let neg = 0
        const d = normal[0] * vertices[i][0] + normal[1] * vertices[i][1] + normal[2] * vertices[i][2]
        for (let p = 0; p < vertices.length; p += 1) {
          if (p === i || p === j || p === k) continue
          const side = normal[0] * vertices[p][0] + normal[1] * vertices[p][1] + normal[2] * vertices[p][2] - d
          if (side > 1e-5) pos += 1
          if (side < -1e-5) neg += 1
        }
        if (pos === 0 || neg === 0) triangles.push(pos === 0 ? [i, j, k] : [i, k, j])
      }
    }
  }
  const groups: number[][][] = []
  for (const triangle of triangles) {
    const normal = faceNormal(vertices, triangle)
    const group = groups.find((item) => {
      const other = faceNormal(vertices, item[0])
      return other[0] * normal[0] + other[1] * normal[1] + other[2] * normal[2] > 0.98
    })
    if (group) group.push(triangle)
    else groups.push([triangle])
  }
  const faces = groups.map((group) => uniqueOrderedFace(vertices, group.flat())).filter((face) => face.length >= sidesPerFace)
  return orientFaces(vertices, faces)
}

function uniqueOrderedFace(vertices: Array<[number, number, number]>, indices: number[]): number[] {
  const unique = Array.from(new Set(indices))
  const center = unique.reduce((sum, index) => {
    sum[0] += vertices[index][0]
    sum[1] += vertices[index][1]
    sum[2] += vertices[index][2]
    return sum
  }, [0, 0, 0] as [number, number, number])
  const inv = 1 / unique.length
  center[0] *= inv
  center[1] *= inv
  center[2] *= inv
  const normal = faceNormal(vertices, unique.slice(0, 3))
  const tangent = normalize(Math.abs(normal[1]) < 0.9 ? [-normal[2], 0, normal[0]] : [1, 0, 0])
  const bitangent: [number, number, number] = [
    normal[1] * tangent[2] - normal[2] * tangent[1],
    normal[2] * tangent[0] - normal[0] * tangent[2],
    normal[0] * tangent[1] - normal[1] * tangent[0],
  ]
  return unique.sort((a, b) => {
    const va = vertices[a]
    const vb = vertices[b]
    const aa = Math.atan2(
      (va[0] - center[0]) * bitangent[0] + (va[1] - center[1]) * bitangent[1] + (va[2] - center[2]) * bitangent[2],
      (va[0] - center[0]) * tangent[0] + (va[1] - center[1]) * tangent[1] + (va[2] - center[2]) * tangent[2],
    )
    const bb = Math.atan2(
      (vb[0] - center[0]) * bitangent[0] + (vb[1] - center[1]) * bitangent[1] + (vb[2] - center[2]) * bitangent[2],
      (vb[0] - center[0]) * tangent[0] + (vb[1] - center[1]) * tangent[1] + (vb[2] - center[2]) * tangent[2],
    )
    return aa - bb
  })
}

export function solidForSides(sides: number, percentile = false): DieSolid {
  if (sides === 4) return tetrahedron()
  if (sides === 6) return cube()
  if (sides === 8) return octahedron()
  if (sides === 10 || sides === 100) return d10Solid(percentile || sides === 100)
  if (sides === 12) return dodecahedron()
  return icosahedron()
}

export function faceNormals(solid: DieSolid): Array<[number, number, number]> {
  return solid.faces.map((face) => faceNormal(solid.vertices, face))
}
