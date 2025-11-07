package com.saarthix.jobs.service;

import com.saarthix.jobs.model.Role;
import com.saarthix.jobs.model.User;
import com.saarthix.jobs.repository.UserRepository;
import org.springframework.security.oauth2.client.oidc.userinfo.OidcUserRequest;
import org.springframework.security.oauth2.client.oidc.userinfo.OidcUserService;
import org.springframework.security.oauth2.client.userinfo.DefaultOAuth2UserService;
import org.springframework.security.oauth2.client.userinfo.OAuth2UserRequest;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.oidc.user.OidcUser;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.stereotype.Service;

import java.util.EnumSet;
import java.util.Map;
import java.util.Optional;

@Service
public class CustomOAuth2UserService extends DefaultOAuth2UserService {

    private final UserRepository userRepository;
    private final OidcUserService oidcDelegate = new OidcUserService();

    public CustomOAuth2UserService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Override
    public OAuth2User loadUser(OAuth2UserRequest userRequest) throws OAuth2AuthenticationException {
        OAuth2User oAuth2User = super.loadUser(userRequest);
        processUser("oauth2", oAuth2User.getAttributes());
        return oAuth2User;
    }

    public OidcUser loadOidcUser(OidcUserRequest userRequest) throws OAuth2AuthenticationException {
        OidcUser oidcUser = oidcDelegate.loadUser(userRequest);
        processUser("oidc", oidcUser.getAttributes());
        return oidcUser;
    }

    private void processUser(String flowType, Map<String, Object> attributes) {
        System.out.println("🔥 Google OAuth login triggered! [" + flowType + "]");

        String email = (String) attributes.get("email");
        String name = (String) attributes.getOrDefault("name", attributes.get("given_name"));
        String picture = (String) attributes.get("picture");

        if (email == null || email.isBlank()) {
            System.out.println("⚠️ Google profile missing email, skipping persistence.");
            return;
        }

        Optional<User> existingUser = userRepository.findByEmail(email);

        if (existingUser.isPresent()) {
            User user = existingUser.get();
            boolean updated = false;

            if (name != null && !name.equals(user.getName())) {
                user.setName(name);
                updated = true;
            }

            if (picture != null && !picture.equals(user.getProfilePicture())) {
                user.setProfilePicture(picture);
                updated = true;
            }

            if (!"GOOGLE".equalsIgnoreCase(user.getAuthProvider())) {
                user.setAuthProvider("GOOGLE");
                updated = true;
            }

            if (user.getRoles() == null || user.getRoles().isEmpty()) {
                user.setRoles(EnumSet.of(Role.ROLE_CANDIDATE));
                updated = true;
            }

            if (updated) {
                userRepository.save(user);
                System.out.println("ℹ️ Updated existing Google user: " + email);
            } else {
                System.out.println("ℹ️ Google user already exists: " + email);
            }
        } else {
            User newUser = new User();
            newUser.setEmail(email);
            newUser.setName(name);
            newUser.setProfilePicture(picture);
            newUser.setAuthProvider("GOOGLE");
            newUser.setRoles(EnumSet.of(Role.ROLE_CANDIDATE));
            userRepository.save(newUser);
            System.out.println("✅ Saved new Google user: " + email);
        }
    }
}

