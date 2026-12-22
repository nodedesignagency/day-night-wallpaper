# Setup guide

Three parts: put the service online, make the Shortcut, then make it run by itself.
Button names can differ slightly between iOS versions.

## 1. Put it online (Vercel, free for personal use)

1. Go to vercel.com and sign up with **GitHub**.
2. Choose **Add New > Project** and import **day-night-wallpaper**.
3. Leave every setting as it is and press **Deploy**.
4. Open the address Vercel gives you, such as `https://your-project.vercel.app`, **on your iPhone**.
5. Tap **Use my location**. You should see your sky as it is now.
6. Choose your iPhone model and tap **Copy link**.

## 2. Prepare a wallpaper to replace

1. On the lock screen, hold a finger on the screen, then tap **+**.
2. Choose **Photos**, pick any picture, then **Add** and **Set as Wallpaper Pair**.

The Shortcut replaces the picture in this wallpaper.

## 3. Make the Shortcut

Open **Shortcuts**, tap **+**, name it **Sky wallpaper**, and add these actions in order:

1. **Get Current Location**. If it offers a precision, choose about 3 km. It's faster and enough.
2. **Text**. Paste the link you copied, then fill in the two gaps:
   - Put the cursor right after `lat=`, insert the **Current Location** variable, tap it and choose **Latitude**.
   - Put the cursor right after `lon=`, insert **Current Location** again and choose **Longitude**.
3. **Get Contents of URL**, using the **Text** from step 2.
4. **Set Wallpaper Photo**, using **Contents of URL**. Choose the wallpaper from part 2, for Lock Screen and Home Screen.
   Open the action's options and turn **Show Preview** off. Turn **Crop to Subject** off too if you see it.

Press play. Allow location (**While Using** or **Always**), the web address and the wallpaper change when asked.

## 4. Make it run by itself

In **Shortcuts > Automation**, tap **+ > Time of Day**. Pick the time, **Daily**, and **Run Immediately**, then choose **Sky wallpaper**.

**Start with one**, a few minutes from now. Lock the phone and check that the wallpaper changes. If it does, add the rest:

| When | Times |
|---|---|
| Around sunrise | 30 minutes before, at sunrise, 1 hour after |
| Daytime | 9:10, 11:10, 13:10, 15:10 |
| Around sunset | 1 hour before, 15 minutes before, at sunset, 30 minutes after, 1 hour after |
| Night | 21:10, 0:10, 3:10 |

The sunrise and sunset ones follow the seasons by themselves. Add more daytime ones if you want the weather to be fresher.

## If something goes wrong

- **It works by hand but not when locked:** in the Shortcut's settings, open **Privacy** and turn on **Allow Running When Locked**.
- **The place is slightly wrong:** when the phone sends no location, the service uses the rough location of your internet connection. A VPN can put that in another city.
- **Location never works while locked:** delete **Get Current Location** and type your own numbers after `lat=` and `lon=`.
- **The wallpaper stays the same:** open the link in Safari. If there's a problem, it says what in plain words.
