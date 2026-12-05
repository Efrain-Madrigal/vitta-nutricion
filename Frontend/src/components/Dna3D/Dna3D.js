import React, { useEffect, useRef } from 'react';
import './Dna3D.css';

const vertexShaderSource = `
  attribute vec3 aPosition;
  attribute vec3 aNormal;
  attribute vec3 aColor;
  uniform mat4 uMvp;
  uniform mat4 uModel;
  varying vec3 vNormal;
  varying vec3 vWorldPosition;
  varying vec3 vObjectPosition;
  varying vec3 vColor;
  void main() {
    vec4 worldPosition = uModel * vec4(aPosition, 1.0);
    vWorldPosition = worldPosition.xyz;
    vObjectPosition = aPosition;
    vNormal = mat3(uModel) * aNormal;
    vColor = aColor;
    gl_Position = uMvp * vec4(aPosition, 1.0);
  }
`;

const fragmentShaderSource = `
  precision mediump float;
  varying vec3 vNormal;
  varying vec3 vWorldPosition;
  varying vec3 vObjectPosition;
  varying vec3 vColor;
  void main() {
    float grain = fract(sin(dot(floor(vObjectPosition * 115.0), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
    vec3 normal = normalize(vNormal + vec3(grain - 0.5, 0.0, 0.5 - grain) * 0.075);
    vec3 lightDirection = normalize(vec3(-0.55, 0.78, 1.0));
    vec3 warmLightDirection = normalize(vec3(0.75, 0.18, 0.65));
    vec3 viewDirection = normalize(vec3(0.0, 0.0, 10.2) - vWorldPosition);
    float diffuse = max(dot(normal, lightDirection), 0.0);
    vec3 reflected = reflect(-lightDirection, normal);
    float specular = pow(max(dot(reflected, viewDirection), 0.0), 48.0);
    float warmSpecular = pow(max(dot(reflect(-warmLightDirection, normal), viewDirection), 0.0), 34.0);
    float rim = pow(1.0 - max(dot(normal, viewDirection), 0.0), 1.75);
    float textureTone = 0.94 + grain * 0.095;
    vec3 color = vColor * (0.24 + diffuse * 0.82) * textureTone;
    color += vec3(0.82, 0.96, 0.82) * specular * 0.9;
    color += vec3(1.0, 0.76, 0.42) * warmSpecular * 0.36;
    float greenMaterial = step(vColor.r, vColor.g * 0.65);
    vec3 neonRim = mix(vec3(1.0, 0.68, 0.24), vec3(0.12, 1.0, 0.55), greenMaterial);
    color += neonRim * rim * 1.15;
    color += vColor * 0.1;
    gl_FragColor = vec4(color, 1.0);
  }
`;

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const message = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(message || 'No se pudo compilar el shader 3D.');
  }
  return shader;
}

function addTriangle(data, a, b, c, color) {
  [a, b, c].forEach((point) => {
    data.positions.push(...point.position);
    data.normals.push(...point.normal);
    data.colors.push(...color);
  });
}

function createSphere(data, center, radius, color, rows = 20, columns = 32) {
  for (let row = 0; row < rows; row += 1) {
    const theta1 = (row / rows) * Math.PI;
    const theta2 = ((row + 1) / rows) * Math.PI;
    for (let column = 0; column < columns; column += 1) {
      const phi1 = (column / columns) * Math.PI * 2;
      const phi2 = ((column + 1) / columns) * Math.PI * 2;
      const point = (theta, phi) => {
        const normal = [Math.sin(theta) * Math.cos(phi), Math.cos(theta), Math.sin(theta) * Math.sin(phi)];
        return {
          normal,
          position: [center[0] + normal[0] * radius, center[1] + normal[1] * radius, center[2] + normal[2] * radius],
        };
      };
      const p1 = point(theta1, phi1);
      const p2 = point(theta2, phi1);
      const p3 = point(theta2, phi2);
      const p4 = point(theta1, phi2);
      addTriangle(data, p1, p2, p3, color);
      addTriangle(data, p1, p3, p4, color);
    }
  }
}

function createCylinder(data, start, end, radius, color, segments = 12) {
  const axis = [end[0] - start[0], end[1] - start[1], end[2] - start[2]];
  const length = Math.hypot(...axis);
  const direction = axis.map((value) => value / length);
  const reference = Math.abs(direction[1]) > 0.92 ? [1, 0, 0] : [0, 1, 0];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const normalize = (vector) => {
    const magnitude = Math.hypot(...vector) || 1;
    return vector.map((value) => value / magnitude);
  };
  const u = normalize(cross(direction, reference));
  const v = normalize(cross(direction, u));

  for (let segment = 0; segment < segments; segment += 1) {
    const angle1 = (segment / segments) * Math.PI * 2;
    const angle2 = ((segment + 1) / segments) * Math.PI * 2;
    const normalAt = (angle) => normalize([
      u[0] * Math.cos(angle) + v[0] * Math.sin(angle),
      u[1] * Math.cos(angle) + v[1] * Math.sin(angle),
      u[2] * Math.cos(angle) + v[2] * Math.sin(angle),
    ]);
    const vertex = (base, normal) => ({
      normal,
      position: [base[0] + normal[0] * radius, base[1] + normal[1] * radius, base[2] + normal[2] * radius],
    });
    const a1 = normalAt(angle1);
    const a2 = normalAt(angle2);
    const p1 = vertex(start, a1);
    const p2 = vertex(end, a1);
    const p3 = vertex(end, a2);
    const p4 = vertex(start, a2);
    addTriangle(data, p1, p2, p3, color);
    addTriangle(data, p1, p3, p4, color);
  }
}

function createDnaGeometry() {
  const data = { positions: [], normals: [], colors: [] };
  const steps = 52;
  const height = 5.4;
  const helixRadius = 1.4;
  const turns = 3;
  const green = [0.13, 0.66, 0.49];
  const gold = [0.78, 0.65, 0.36];

  for (let step = 0; step <= steps; step += 1) {
    const t = step / steps;
    const y = t * height - height / 2;
    const angle = t * Math.PI * 2 * turns;
    const first = [Math.cos(angle) * helixRadius, y, Math.sin(angle) * helixRadius];
    const second = [-first[0], y, -first[2]];
    createSphere(data, first, 0.17, green);
    createSphere(data, second, 0.17, gold);

    if (step < steps) {
      const midpoint = [(first[0] + second[0]) / 2, y, (first[2] + second[2]) / 2];
      createCylinder(data, first, midpoint, 0.062, [0.31, 0.62, 0.43], 16);
      createCylinder(data, midpoint, second, 0.062, [0.79, 0.68, 0.43], 16);
      createSphere(data, midpoint, 0.09, step % 2 === 0 ? [0.79, 0.68, 0.43] : [0.31, 0.62, 0.43], 12, 18);
    }
  }

  return data;
}

function identityMatrix() {
  return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
}

function multiplyMatrices(a, b) {
  const result = new Array(16).fill(0);
  for (let column = 0; column < 4; column += 1) {
    for (let row = 0; row < 4; row += 1) {
      for (let index = 0; index < 4; index += 1) {
        result[column * 4 + row] += a[index * 4 + row] * b[column * 4 + index];
      }
    }
  }
  return result;
}

function perspectiveMatrix(fieldOfView, aspect, near, far) {
  const scale = 1 / Math.tan(fieldOfView / 2);
  return [
    scale / aspect, 0, 0, 0,
    0, scale, 0, 0,
    0, 0, (far + near) / (near - far), -1,
    0, 0, (2 * far * near) / (near - far), 0,
  ];
}

function rotationYMatrix(angle) {
  const cosine = Math.cos(angle);
  const sine = Math.sin(angle);
  return [cosine, 0, -sine, 0, 0, 1, 0, 0, sine, 0, cosine, 0, 0, 0, 0, 1];
}

function rotationZMatrix(angle) {
  const cosine = Math.cos(angle);
  const sine = Math.sin(angle);
  return [cosine, sine, 0, 0, -sine, cosine, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
}

function translationMatrix(x, y, z) {
  const matrix = identityMatrix();
  matrix[12] = x;
  matrix[13] = y;
  matrix[14] = z;
  return matrix;
}

function scaleMatrix(scale) {
  return [scale, 0, 0, 0, 0, scale, 0, 0, 0, 0, scale, 0, 0, 0, 0, 1];
}

function Dna3D() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const gl = canvas?.getContext('webgl', { alpha: true, antialias: true, powerPreference: 'low-power' });
    if (!gl) return undefined;

    let program;
    let animationFrame;
    let previousTime = 0;
    let rotation = 0;
    let disposed = false;

    try {
      const vertexShader = compileShader(gl, gl.VERTEX_SHADER, vertexShaderSource);
      const fragmentShader = compileShader(gl, gl.FRAGMENT_SHADER, fragmentShaderSource);
      program = gl.createProgram();
      gl.attachShader(program, vertexShader);
      gl.attachShader(program, fragmentShader);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));

      const geometry = createDnaGeometry();
      const buffer = gl.createBuffer();
      const interleaved = new Float32Array(geometry.positions.length / 3 * 9);
      for (let index = 0; index < geometry.positions.length / 3; index += 1) {
        const offset = index * 9;
        for (let component = 0; component < 3; component += 1) {
          interleaved[offset + component] = geometry.positions[index * 3 + component];
          interleaved[offset + 3 + component] = geometry.normals[index * 3 + component];
          interleaved[offset + 6 + component] = geometry.colors[index * 3 + component];
        }
      }

      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, interleaved, gl.STATIC_DRAW);
      gl.useProgram(program);

      const stride = 9 * Float32Array.BYTES_PER_ELEMENT;
      [
        ['aPosition', 3, 0],
        ['aNormal', 3, 3 * Float32Array.BYTES_PER_ELEMENT],
        ['aColor', 3, 6 * Float32Array.BYTES_PER_ELEMENT],
      ].forEach(([name, size, offset]) => {
        const location = gl.getAttribLocation(program, name);
        gl.enableVertexAttribArray(location);
        gl.vertexAttribPointer(location, size, gl.FLOAT, false, stride, offset);
      });

      const mvpLocation = gl.getUniformLocation(program, 'uMvp');
      const modelLocation = gl.getUniformLocation(program, 'uModel');
      const vertexCount = geometry.positions.length / 3;
      gl.enable(gl.DEPTH_TEST);
      gl.disable(gl.CULL_FACE);
      gl.clearColor(0, 0, 0, 0);

      const render = (time) => {
        if (disposed) return;
        const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.6);
        const width = Math.max(1, Math.floor(canvas.clientWidth * pixelRatio));
        const height = Math.max(1, Math.floor(canvas.clientHeight * pixelRatio));
        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width;
          canvas.height = height;
          gl.viewport(0, 0, width, height);
        }

        const delta = previousTime ? Math.min((time - previousTime) / 1000, 0.05) : 0;
        previousTime = time;
        rotation += delta * 0.62;

        const mobileView = canvas.clientWidth < 700;
        const modelScale = mobileView ? 1.32 : 1.72;
        const model = multiplyMatrices(
          translationMatrix(mobileView ? 0.25 : 0.95, 0, 0),
          multiplyMatrices(
            rotationZMatrix(-0.56),
            multiplyMatrices(rotationYMatrix(rotation), scaleMatrix(modelScale)),
          ),
        );
        const view = translationMatrix(0, 0, mobileView ? -10.2 : -10.1);
        const projection = perspectiveMatrix((mobileView ? 35 : 34) * Math.PI / 180, width / height, 0.1, 100);
        const mvp = multiplyMatrices(projection, multiplyMatrices(view, model));

        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.uniformMatrix4fv(modelLocation, false, new Float32Array(model));
        gl.uniformMatrix4fv(mvpLocation, false, new Float32Array(mvp));
        gl.drawArrays(gl.TRIANGLES, 0, vertexCount);
        animationFrame = window.requestAnimationFrame(render);
      };

      animationFrame = window.requestAnimationFrame(render);
    } catch (error) {
      console.error('No se pudo iniciar la animación 3D del ADN:', error);
      if (program) gl.deleteProgram(program);
      return undefined;
    }

    return () => {
      disposed = true;
      window.cancelAnimationFrame(animationFrame);
      if (program) gl.deleteProgram(program);
    };
  }, []);

  return (
    <div className="dna-3d-stage" aria-hidden="true">
      <canvas className="dna-3d-canvas" ref={canvasRef} />
    </div>
  );
}

export default Dna3D;
