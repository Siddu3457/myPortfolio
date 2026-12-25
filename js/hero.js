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

// The three numbers are counted from the page, so they stay right as you add more.
document.querySelectorAll("[data-count]").forEach((number) => {
  number.textContent = document.querySelectorAll(number.dataset.count).length;
});
