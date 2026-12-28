// DSH Go · AGPL-3.0 · excerpt of app/android/app/src/main/kotlin/io/github/ccch1mneyyy/dsh_app/pet/PetOverlay.kt, 8d197d8a9f0f77bdcaf953cc5c05e514425a1032
private fun wheelLabel(item: PetMenuItem): String = AppStrings.get(app, when (item) {
        PetMenuItem.ASK -> if (companionResident) R.string.pet_wheel_talk else R.string.pet_ask
        PetMenuItem.NEW_CHAT -> R.string.pet_new_chat
        PetMenuItem.SCREENSHOT -> R.string.pet_wheel_screenshot
        PetMenuItem.STOP -> R.string.pet_wheel_stop
        PetMenuItem.SWITCH_HOST -> R.string.pet_wheel_hosts
        PetMenuItem.SNOOZE -> R.string.pet_wheel_snooze
        PetMenuItem.SETTINGS -> R.string.pet_wheel_settings
        PetMenuItem.ROOM -> R.string.pet_wheel_room
        PetMenuItem.UNWATCH -> R.string.pet_wheel_unwatch
        PetMenuItem.WATCH -> R.string.pet_wheel_watch
        PetMenuItem.TUCK -> R.string.pet_wheel_tuck
        PetMenuItem.HIDE_HOUR -> R.string.pet_wheel_hide
    })
