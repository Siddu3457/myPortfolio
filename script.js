// The photo is hidden by default. If images/photo.png loads, show it and hide the
// placeholder letter. If the file is missing, nothing breaks: you just see the circle.
const portrait = document.querySelector(".portrait");
const photo = document.querySelector(".photo");
 
function showPhoto() {
  portrait.classList.add("has-photo");
}
 
if (photo.complete && photo.naturalWidth > 0) {
  showPhoto();
} else {
  photo.addEventListener("load", showPhoto);
}
 