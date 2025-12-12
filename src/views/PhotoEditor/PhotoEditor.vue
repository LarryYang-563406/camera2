<template>
  <div id="PhotoEditor">
    <h1>Photo Editor</h1>

    <!-- 圖片裁切元件的容器 -->
    <div class="photo-container">
      <div ref="cropperContainer" class="cropper-box"></div>

      <div>
        <button @click="rotate(90)">Rotate 90</button>
        <button @click="rotate_spcific(rotateDegree)">Rotate Specific</button>
        <input name="rotateDegree" type="text" v-model="rotateDegree" />
        <button @click="cropToBlob()">cropToBlob</button>
        <button @click="cropToBase64()">cropToBase64</button>
        <button @click="flipImageHorizon()">水平翻轉</button>
        <button @click="flipImageVertical()">垂直翻轉</button>
        <button @click="takeImage()">讀取圖檔</button>
        <input id="srcInput" type="file" style="display: none;" @change="uploadFile($event)"/>

        <button @click="resetImage()">重置</button>
        <button @click="removeImageSrc()">清除圖檔</button>
        <input name="watermarkText" type="text" v-model="watermarkText" />
        <button @click="setWatermark(watermarkText)">設定浮水印文字</button>
      </div>
    </div>

    



    
    <!-- 展示裁切後結果 -->
    <div v-if="croppedUrl">
      <h3>Cropped result:</h3>
      <img :src="croppedUrl" />
    </div>

  </div>
</template>

<script setup lang="ts">
console.log('===== setup start =====')
import { ref, onMounted, onUnmounted, watch, nextTick } from "vue"
import ImageCropper from "./Pure-js-image-cropper"

// 
const cropperContainer = ref<HTMLElement | null>(null)
let cropper: ImageCropper | null = null

const croppedUrl = ref("")
const picSrc = ref<string>('')
const watermarkText = ref<string>('')
const rotateDegree = ref<string>('')

onMounted(async() => {
  console.log('===== onMounted start =====')
  
  // 等待渲染
  // await nextTick()
  // await new Promise(r=>setTimeout(()=>{console.log('timeout done');r('')},2000))
  // await new Promise(r => requestAnimationFrame(r))

  const containerEl = cropperContainer.value
  if (!containerEl) return console.warn("Container not found")

  // console.log('onMounted cropperContainer: ', containerEl)
  initImage(containerEl)
})

// 清除事件
onUnmounted(() => {
  if (cropper) destroyIamgeCropper(cropper)
})

function initImage(containerEl: HTMLElement){
  
  cropper = new ImageCropper(
    containerEl,
    {
      src: "",
      borderStyle: {
        width: "2px",
        color: "#00aaff",
        style: "solid"
      },
      handleStyle: {
        width: "10px",
        height: "10px",
        background: "#ffffff",
        border: "1px solid #00aaff"
      }
    }
  );
}

function rotate(deg: number) {
  cropper.rotate(deg)
}

function rotate_spcific(deg: number) {
  cropper.rotate_spcific(deg)
}

// 裁切取blob
async function cropToBlob() {
  const blob = await cropper.getCroppedBlob()
  croppedUrl.value = URL.createObjectURL(blob)
}

// 裁切取bae64
async function cropToBase64() {
  const bae64 = await cropper.getCroppedDataURL()
  croppedUrl.value = bae64
}


function takeImage() {
  const srcInputElement = document.querySelector('#srcInput') as HTMLInputElement;
  if (!srcInputElement) return;

  // Trigger file selection
  srcInputElement.click();

}

// 傳src path給Image Object
function uploadFile(event: Event){
  const target = event.target as HTMLInputElement
  if (target.files && target.files[0]) {
    const file = target.files[0]

    // Create a temporary object URL for the file
    const url = URL.createObjectURL(file);

    // Set cropper source
    // console.log('>>>>>uploadFile url: ', url)
    cropper.setImageSrc(url);

    // Optional: revoke the object URL later to free memory
    // URL.revokeObjectURL(url); // do this after the image is loaded

    // Reset so choosing the SAME file again will trigger change
    target.value = ""
  }
} 


function resetImage(){
  cropper.resetImage()
}

function removeImageSrc(){
  cropper.removeImageSrc()
}

function setWatermark(watermarkText: string){
  console.log(watermarkText)
  cropper.setWatermark(watermarkText)
}

function destroyIamgeCropper(cropper: ImageCropper){
  cropper.destroy()
}

function flipImageHorizon(){
  cropper.flip()
}

function flipImageVertical(){
  cropper.flip(false)
}


</script>

<style lang="scss" scoped>

.photo-container{
  display: flex;
  justify-content: center;
  flex-wrap: wrap
}

.cropper-box {
  width: 600px;
  max-width: 800px;
  height: 600px;
  border: 2px solid #e46767;
  position: relative;
  overflow: hidden;
  flex: 0 0 100%;
}

</style>
