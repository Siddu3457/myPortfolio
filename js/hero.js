// Hero photo: if images/photo.png exists, show it in the frame.
const photoFrame = document.querySelector(".photo-frame");
const photo = document.querySelector(".photo");
function showPhoto() {
  photoFrame.classList.add("has-photo");
}
if (photo.complete && photo.naturalWidth > 0) {
  showPhoto();
} else {
  photo.addEventListener("load", showPhoto);
}
