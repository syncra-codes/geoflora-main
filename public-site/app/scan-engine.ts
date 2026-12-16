
import {
  CanvasTexture, Color, ExtrudeGeometry, Mesh, MeshStandardMaterial, OrthographicCamera, PlaneGeometry,
  Scene, ShaderMaterial, Shape, ShapeGeometry, SRGBColorSpace, TextureLoader, Vector2, WebGLRenderer,
  WebGLRenderTarget, Vector4, AmbientLight, DirectionalLight, Group, MeshBasicMaterial, CapsuleGeometry, NoToneMapping,
} from "three";
import { plants } from "./landing-content";
import { plantLayout, stageCrop, stageImages, type PlantFocus, type Point } from "./scan-geometry";

type Frame = { point: Point; aim: Point | null; result: number | null; focus: PlantFocus };

const flatVertex = [
  "varying vec2 vUv;",
  "void main(){vUv=uv;gl_Position=vec4(position.xy,0.0,1.0);}",
].join("\n");

function rounded(w: number, h: number, r: number) {
  const x = -w / 2, y = -h / 2;
  const shape = new Shape();
  shape.moveTo(x + r, y);
  shape.lineTo(x + w - r, y);
  shape.quadraticCurveTo(x + w, y, x + w, y + r);
  shape.lineTo(x + w, y + h - r);
  shape.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  shape.lineTo(x + r, y + h);
  shape.quadraticCurveTo(x, y + h, x, y + h - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);
  return shape;
}

export async function createScanner(canvas: HTMLCanvasElement) {
  let renderer: WebGLRenderer;
  try {
    const context = canvas.getContext("webgl2", { alpha: false, antialias: true, powerPreference: "low-power" });
    if (!context) return null;
    renderer = new WebGLRenderer({ canvas, context });
  } catch {
    return null;
  }
  if (!renderer.getContext()) return null;
  const loader = new TextureLoader();
  const [woodland, lagundi, tawa] = await Promise.all(
    [stageImages.background, stageImages.lagundi, stageImages.tawa].map((url) => loader.loadAsync(url).catch(() => null)),
  );
  if (!woodland || !lagundi || !tawa) {
    woodland?.dispose(); lagundi?.dispose(); tawa?.dispose();
    renderer.dispose();
    return null;
  }
  const softPlate = document.createElement("canvas");
  softPlate.width = Math.round(woodland.image.width / 2);
  softPlate.height = Math.round(woodland.image.height / 2);
  const plateContext = softPlate.getContext("2d")!;
  plateContext.filter = "blur(8px)";
  plateContext.drawImage(woodland.image, -12, -12, softPlate.width + 24, softPlate.height + 24);
  const softWoodland = new CanvasTexture(softPlate);
  const assets = [woodland, lagundi, tawa];
  for (const texture of [...assets, softWoodland]) texture.colorSpace = SRGBColorSpace;
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NoToneMapping;
  renderer.autoClear = false;
  const buffer = new WebGLRenderTarget(1, 1, { depthBuffer: false });
  const quad = new PlaneGeometry(2, 2);
  const overlay = document.createElement("canvas");
  overlay.width = 256;
  overlay.height = 512;
  const ctx = overlay.getContext("2d")!;
  const overlayTexture = new CanvasTexture(overlay);
  overlayTexture.colorSpace = SRGBColorSpace;
  let displayedResult: number | null | undefined;
  function drawUi(result: number | null) {
    if (result === displayedResult) return;
    displayedResult = result;
    ctx.clearRect(0, 0, 256, 512);
    const topShade = ctx.createLinearGradient(0, 0, 0, 135);
    topShade.addColorStop(0, "#0f1c13e6");
    topShade.addColorStop(1, "#0f1c1300");
    ctx.fillStyle = topShade;
    ctx.fillRect(0, 0, 256, 135);
    ctx.fillStyle = "#151a16";
    ctx.beginPath();
    ctx.roundRect(89, 13, 78, 21, 11);
    ctx.fill();
    ctx.font = "bold 16px sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "#f4f4e8";
    ctx.fillText("Leaf scan", 128, 68);
    ctx.strokeStyle = result === null ? "#f0f6e8" : "#d9ed9f";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    for (const [x, y, dx, dy] of [[50, 163, 1, 1], [206, 163, -1, 1], [50, 329, 1, -1], [206, 329, -1, -1]]) {
      ctx.beginPath();
      ctx.moveTo(x, y + 23 * dy);
      ctx.lineTo(x, y);
      ctx.lineTo(x + 23 * dx, y);
      ctx.stroke();
    }
    if (result !== null) {
      ctx.fillStyle = "#13241ac4";
      ctx.beginPath();
      ctx.roundRect(15, 366, 226, 111, 19);
      ctx.fill();
      ctx.strokeStyle = "#edf8e5b0";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.textAlign = "left";
      ctx.fillStyle = "#d9ed9f";
      ctx.font = "bold 13px sans-serif";
      ctx.fillText("Suggested match", 30, 394);
      ctx.fillStyle = "#fcfaf0";
      ctx.font = "bold 26px sans-serif";
      ctx.fillText(plants[result].name, 30, 427);
      ctx.font = "italic 14px sans-serif";
      ctx.fillText(plants[result].scientific, 30, 451);
    } else {
      ctx.strokeStyle = "#fcfaf0";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(128, 436, 22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "#fcfaf0";
      ctx.beginPath();
      ctx.arc(128, 436, 17, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#fcfaf0";
    ctx.beginPath();
    ctx.roundRect(88, 493, 80, 4, 2);
    ctx.fill();
    overlayTexture.needsUpdate = true;
  }


  const stageMaterial = new ShaderMaterial({
    uniforms: {
      sceneImage: { value: woodland }, softScene: { value: softWoodland }, lagundiImage: { value: lagundi }, tawaImage: { value: tawa },
      scale: { value: new Vector2() }, offset: { value: new Vector2() },
      lagundiRect: { value: new Vector4() }, tawaRect: { value: new Vector4() }, focus: { value: new Vector2() },
    },
    vertexShader: flatVertex,
    fragmentShader: [
      "uniform sampler2D sceneImage, softScene, lagundiImage, tawaImage;",
      "uniform vec2 scale, offset, focus; uniform vec4 lagundiRect, tawaRect;",
      "varying vec2 vUv;",
      "vec4 sampleFocus(sampler2D plant, vec4 rect, float selected, float ambient){",
      "  vec2 anchor=vec2(rect.x+rect.z*.5,rect.y);",
      "  vec2 uv=(anchor+(vUv-anchor)/(1.+.085*selected)-rect.xy)/rect.zw;",
      "  if(any(lessThan(uv,vec2(-.025)))||any(greaterThan(uv,vec2(1.025))))return vec4(0.);",
      "  vec4 sprite=texture2D(plant,uv);",
      "  float blur=ambient*.018;",
      "  if(blur>.001){",
      "    vec2 d=vec2(blur,0.);",
      "    sprite=sprite*.4+(texture2D(plant,uv-d)+texture2D(plant,uv+d)+texture2D(plant,uv-d.yx)+texture2D(plant,uv+d.yx))*.15;",
      "  }",
      "  sprite.rgb*=1.+selected*.15-ambient*.48;",
      "  return sprite;",
      "}",
      "void main(){",
      "  vec2 uv=vUv*scale+offset;",
      "  float power=max(focus.x,focus.y);",
      "  vec3 color=texture2D(sceneImage,uv).rgb;",
      "  if(power>.002) color=mix(color,texture2D(softScene,uv).rgb,power)*(1.-power*.63);",
      "  vec4 left=sampleFocus(lagundiImage,lagundiRect,focus.x,focus.y);",
      "  vec4 right=sampleFocus(tawaImage,tawaRect,focus.y,focus.x);",
      "  gl_FragColor=vec4(mix(mix(color,left.rgb,left.a),right.rgb,right.a),1.);",
      "}",
    ].join("\n"),
    depthTest: false, depthWrite: false,
  });
  const backdrop = new Scene();
  backdrop.add(new Mesh(quad, stageMaterial));
  const copyMaterial = new ShaderMaterial({
    uniforms: { stage: { value: buffer.texture } }, vertexShader: flatVertex,
    fragmentShader: [
      "uniform sampler2D stage; varying vec2 vUv;",
      "void main(){gl_FragColor=texture2D(stage,vUv);",
      "#include <colorspace_fragment>",
      "}",
    ].join("\n"),
    depthTest: false, depthWrite: false,
  });
  const display = new Scene();
  display.add(new Mesh(quad, copyMaterial));

  const device = new Group();
  const phone = new Scene();
  const camera = new OrthographicCamera(-1, 1, 1, -1, .1, 1500);
  camera.position.z = 600;
  phone.add(device);
  const mainLight = new DirectionalLight("#f5f4d5", 3.5);
  mainLight.position.set(-65, 90, 190);
  phone.add(mainLight, new AmbientLight("#e6f2ee", 1.35));
  const shellMaterial = new MeshStandardMaterial({ color: new Color("#92988f"), metalness: .63, roughness: .34 });
  const rimMaterial = new MeshBasicMaterial({ color: "#101a16" });
  const shell = new Mesh(new ExtrudeGeometry(rounded(108, 218, 17), {
    depth: 7, bevelEnabled: true, bevelSegments: 3, bevelSize: 2, bevelThickness: 2, curveSegments: 10,
  }), shellMaterial);
  device.add(shell);
  const rim = new Mesh(new ShapeGeometry(rounded(105, 215, 16), 12), rimMaterial);
  rim.position.z = 9.4;
  device.add(rim);
  const key = new Mesh(new CapsuleGeometry(1.15, 23, 3, 6), shellMaterial);
  key.position.set(55.3, 52, 3);
  device.add(key);
  const glass = new ShaderMaterial({
    uniforms: {
      stage: { value: buffer.texture }, overlay: { value: overlayTexture }, resolution: { value: new Vector2(1, 1) }, lock: { value: 0 },
    },
    vertexShader: [
      "varying vec2 screenUv;",
      "void main(){screenUv=position.xy/vec2(98.,208.)+.5;",
      "gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    ].join("\n"),
    fragmentShader: [
      "uniform sampler2D stage,overlay; uniform vec2 resolution; uniform float lock; varying vec2 screenUv;",
      "void main(){",
      "vec3 underlying=texture2D(stage,gl_FragCoord.xy/resolution).rgb;",
      "vec4 ui=texture2D(overlay,screenUv);",
      "float edge=1.-smoothstep(.001,.015,min(min(screenUv.x,1.-screenUv.x),min(screenUv.y,1.-screenUv.y)));",
      "gl_FragColor=vec4(mix(mix(underlying,ui.rgb,ui.a),vec3(.66,.82,.39),edge*lock*.55),1.);",
      "#include <colorspace_fragment>",
      "}",
    ].join("\n"),
  });
  const screen = new Mesh(new ShapeGeometry(rounded(98, 208, 13), 12), glass);
  screen.position.z = 10;
  device.add(screen);

  let width = 1;
  let height = 1;
  function resize(nextWidth: number, nextHeight: number) {
    width = nextWidth;
    height = nextHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(width, height, false);
    const size = renderer.getDrawingBufferSize(glass.uniforms.resolution.value);
    buffer.setSize(size.x, size.y);
    camera.left = -width / 2;
    camera.right = width / 2;
    camera.top = height / 2;
    camera.bottom = -height / 2;
    camera.updateProjectionMatrix();
  }

  function render(frame: Frame) {
    const crop = stageCrop(width, height);
    stageMaterial.uniforms.scale.value.set(crop.scaleX, crop.scaleY);
    stageMaterial.uniforms.offset.value.set(crop.offsetX, crop.offsetY);
    stageMaterial.uniforms.focus.value.set(...frame.focus);
    [stageMaterial.uniforms.lagundiRect.value, stageMaterial.uniforms.tawaRect.value].forEach((rect: Vector4, index) => {
      const plant = plantLayout(width, height, index);
      const texture = assets[index + 1];
      const sizeX = plant.size * height / width * texture.image.width / texture.image.height;
      rect.set(plant.x - sizeX / 2, 1 - plant.ground, sizeX, plant.size);
    });
    const lock = Math.max(...frame.focus);
    glass.uniforms.lock.value = lock;
    drawUi(frame.result);
    // Composite the same render target into the environment and every pixel of the moving screen.
    renderer.setRenderTarget(buffer);
    renderer.clear();
    renderer.render(backdrop, camera);
    renderer.setRenderTarget(null);
    renderer.clear();
    renderer.render(display, camera);
    const scale = Math.min(height * .49 / 224, width * .4 / 108);
    const bearing = frame.aim ? { x: frame.aim.x - frame.point.x, y: frame.aim.y - frame.point.y } : { x: 0, y: 0 };
    // The modeled rear camera faces -Z, so positive yaw points it left.
    const yaw = Math.max(-.47, Math.min(.47, -bearing.x / Math.max(105, width * .21)));
    const pitch = Math.max(-.33, Math.min(.33, -bearing.y / Math.max(135, height * .26)));
    device.scale.setScalar(scale * (1 + lock * .026));
    device.position.set(frame.point.x - width / 2, height / 2 - frame.point.y, 0);
    device.rotation.set(pitch, yaw, -.035 + yaw * .19);
    renderer.render(phone, camera);
  }

  function dispose() {
    phone.traverse((object) => {
      if (object instanceof Mesh) object.geometry.dispose();
    });
    for (const material of [stageMaterial, copyMaterial, shellMaterial, rimMaterial, glass]) material.dispose();
    for (const resource of [quad, buffer, ...assets, softWoodland, overlayTexture, renderer]) resource.dispose();
  }

  return { resize, render, dispose };
}
